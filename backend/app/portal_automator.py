"""Two-step, human-approved handoff to the Chennai civic grievance portal.

The prepare step opens and fills the portal but never submits the complaint.
A separate API request is required for the submit step. OTP and CAPTCHA remain
for the citizen to complete in the visible browser window.
"""

from __future__ import annotations

import asyncio
import os
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Iterable
from urllib.parse import urljoin

from playwright.async_api import Error as PlaywrightError
from playwright.async_api import Locator, Page, async_playwright


OFFICIAL_PORTAL_URL = os.getenv(
    "OFFICIAL_PORTAL_URL",
    "https://erp.chennaicorporation.gov.in/pgr/",
)
PORTAL_TIMEOUT_MS = int(os.getenv("PORTAL_TIMEOUT_MS", "30000"))
PENDING_BROWSER_TTL_SECONDS = int(os.getenv("PORTAL_PENDING_TTL_SECONDS", "900"))

# The browser session stays in memory between prepare and confirm/cancel calls.
# Run one Uvicorn worker when using this in-memory session store.
ACTIVE_PORTAL_SESSIONS: dict[str, dict[str, Any]] = {}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _result(
    status: str,
    message: str,
    *,
    ooruvoice_id: str | None = None,
    gov_reference_id: str | None = None,
    session_id: str | None = None,
    **extra: Any,
) -> dict[str, Any]:
    result: dict[str, Any] = {
        "status": status,
        "gov_reference_id": gov_reference_id,
        "message": message,
        "session_id": session_id,
    }
    if ooruvoice_id:
        result["ooruvoice_id"] = ooruvoice_id
    result.update(extra)
    return result


async def _first_visible(candidates: Iterable[Locator]) -> Locator | None:
    for candidate in candidates:
        try:
            for index in range(await candidate.count()):
                item = candidate.nth(index)
                if await item.is_visible() and await item.is_enabled():
                    return item
        except PlaywrightError:
            continue
    return None


async def _field(page: Page, keys: tuple[str, ...]) -> Locator | None:
    pattern = re.compile("|".join(re.escape(key) for key in keys), re.IGNORECASE)
    candidates: list[Locator] = []
    for key in keys:
        escaped = key.replace('"', '\\"')
        candidates.extend(
            [
                page.locator(
                    f'input[name*="{escaped}" i], textarea[name*="{escaped}" i], '
                    f'select[name*="{escaped}" i]'
                ),
                page.locator(
                    f'input[id*="{escaped}" i], textarea[id*="{escaped}" i], '
                    f'select[id*="{escaped}" i]'
                ),
            ]
        )
    candidates.extend(
        [
            page.get_by_label(pattern, exact=False),
            page.get_by_placeholder(pattern, exact=False),
            page.get_by_role("textbox", name=pattern),
        ]
    )
    return await _first_visible(candidates)


async def _fill_field(page: Page, keys: tuple[str, ...], value: str | None) -> bool:
    if value is None or not str(value).strip():
        return False
    locator = await _field(page, keys)
    if locator is None:
        return False
    try:
        tag_name = (await locator.evaluate("element => element.tagName")).lower()
        if tag_name == "select":
            wanted = re.sub(r"[^a-z0-9]", "", str(value).lower())
            options = locator.locator("option")
            for index in range(await options.count()):
                option = options.nth(index)
                label = re.sub(r"[^a-z0-9]", "", (await option.inner_text()).lower())
                option_value = re.sub(
                    r"[^a-z0-9]", "", (await option.get_attribute("value") or "").lower()
                )
                if wanted and (
                    wanted == label
                    or wanted == option_value
                    or label in wanted
                    or option_value in wanted
                ):
                    raw_value = await option.get_attribute("value")
                    if raw_value is not None:
                        await locator.select_option(value=raw_value)
                        return True
            return False
        await locator.fill(str(value))
        return True
    except PlaywrightError:
        return False


async def _fill_person_name(page: Page, full_name: str) -> bool:
    name_parts = full_name.split()
    first_name = name_parts[0] if name_parts else ""
    last_name = " ".join(name_parts[1:])
    first = await _field(page, ("first name", "firstname", "first_name", "given name"))
    last = await _field(page, ("last name", "lastname", "last_name", "surname", "family name"))

    if first is not None and (last is not None or not last_name):
        try:
            await first.fill(first_name)
            if last is not None and last_name:
                await last.fill(last_name)
            return True
        except PlaywrightError:
            pass

    full_name_field = await _field(
        page,
        ("full name", "fullname", "citizen name", "applicant name", "complainant name", "name"),
    )
    if full_name_field is not None:
        try:
            await full_name_field.fill(full_name)
            return True
        except PlaywrightError:
            return False
    return False


async def _registration_url(page: Page) -> str:
    if "BeforeReg.do" in page.url:
        return page.url

    links = page.locator("a")
    for index in range(await links.count()):
        link = links.nth(index)
        try:
            label = (await link.inner_text()).strip()
            href = await link.get_attribute("href")
            if href and re.search(r"register.*complaint|complaint.*internet", label, re.IGNORECASE):
                return urljoin(page.url, href)
        except PlaywrightError:
            continue

    # The public GCC landing page links to this registration form.
    return urljoin(OFFICIAL_PORTAL_URL.rstrip("/") + "/", "citizen/BeforeReg.do")


async def _fill_report_fields(page: Page, report_data: dict[str, Any]) -> dict[str, list[str]]:
    filled: list[str] = []
    unmatched: list[str] = []

    user_name = str(report_data.get("user_name") or "").strip()
    if user_name:
        if await _fill_person_name(page, user_name):
            filled.append("user_name")
        else:
            unmatched.append("user_name")

    field_values = [
        (
            "mobile_number",
            ("mobile number", "mobilenumber", "mobile", "phone number", "phone", "contact number"),
            report_data.get("mobile_number"),
        ),
        (
            "email",
            ("email address", "emailaddress", "email", "e-mail"),
            report_data.get("email"),
        ),
        (
            "category",
            ("complaint type", "complainttype", "category", "issue type", "nature of complaint"),
            report_data.get("category"),
        ),
        (
            "description",
            ("details of complaint", "complaint description", "description", "complaint details"),
            report_data.get("description"),
        ),
    ]
    for field_name, keys, raw_value in field_values:
        value = str(raw_value or "").strip()
        if not value:
            continue
        if field_name == "description" and len(value) > 400:
            raise ValueError("The portal limits complaint details to 400 characters. Shorten the description first.")
        if await _fill_field(page, keys, value):
            filled.append(field_name)
        else:
            unmatched.append(field_name)

    address = str(report_data.get("address_text") or "").strip()
    latitude = report_data.get("latitude")
    longitude = report_data.get("longitude")
    coordinates: str | None = None
    if latitude is not None and longitude is not None:
        coordinates = f"GPS coordinates: {latitude}, {longitude}"
        lat_filled = await _fill_field(page, ("latitude", "lat"), str(latitude))
        lng_filled = await _fill_field(page, ("longitude", "lng", "lon"), str(longitude))
        if lat_filled:
            filled.append("latitude")
        if lng_filled:
            filled.append("longitude")

    location_text = " - ".join(part for part in (address, coordinates) if part)
    if location_text:
        location_filled = await _fill_field(
            page,
            ("specific location", "location details", "landmark", "street address", "address", "location"),
            location_text,
        )
        if location_filled:
            filled.append("address_text")
            if coordinates and not ("latitude" in filled and "longitude" in filled):
                filled.append("coordinates_in_location_text")
        else:
            unmatched.append("address_text")

    category = str(report_data.get("category") or "").strip()
    description = str(report_data.get("description") or "").strip()
    title = f"{category}: {description[:90]}".strip(": ")
    if title and await _fill_field(page, ("complaint title", "complainttitle", "title", "subject"), title):
        filled.append("complaint_title")

    return {"filled_fields": filled, "unmatched_fields": unmatched}


async def _verification_challenge(page: Page) -> str | None:
    """Return a challenge label when a visible OTP or CAPTCHA needs a person."""
    inputs = page.locator("input, textarea, iframe")
    for index in range(await inputs.count()):
        item = inputs.nth(index)
        try:
            if not await item.is_visible():
                continue
            attrs = " ".join(
                filter(
                    None,
                    [
                        await item.get_attribute("name"),
                        await item.get_attribute("id"),
                        await item.get_attribute("placeholder"),
                        await item.get_attribute("aria-label"),
                        await item.get_attribute("title"),
                        await item.get_attribute("src"),
                    ],
                )
            ).lower()
            if "captcha" in attrs or "recaptcha" in attrs:
                return "CAPTCHA"
            if re.search(r"\botp\b|one.?time|verification.?code", attrs):
                return "OTP"
        except PlaywrightError:
            continue

    try:
        body_text = (await page.locator("body").inner_text()).lower()
    except PlaywrightError:
        body_text = ""
    if "captcha" in body_text or "recaptcha" in body_text:
        return "CAPTCHA"
    if re.search(r"\botp\b|one.?time password|submit.*otp", body_text):
        return "OTP"
    return None


async def _has_unfilled_required_fields(page: Page) -> list[str]:
    invalid = page.locator("input:invalid, textarea:invalid, select:invalid")
    names: list[str] = []
    for index in range(await invalid.count()):
        item = invalid.nth(index)
        try:
            if not await item.is_visible():
                continue
            name = (
                await item.get_attribute("aria-label")
                or await item.get_attribute("name")
                or await item.get_attribute("id")
                or "required field"
            )
            names.append(name)
        except PlaywrightError:
            names.append("required field")
    return names


async def _submit_button(page: Page) -> Locator | None:
    return await _first_visible(
        [
            page.get_by_role(
                "button",
                name=re.compile(r"submit complaint|submit grievance|register complaint|submit", re.IGNORECASE),
            ),
            page.locator('input[type="submit"]'),
            page.locator('button[name*="submit" i], input[name*="submit" i]'),
        ]
    )


def _reference_from_text(text: str) -> str | None:
    patterns = (
        r"(?:complaint\s*(?:no\.?|number|#)|acknowledg\w*\s*(?:no\.?|number)?|reference\s*(?:no\.?|number)?)\s*[:#-]?\s*([A-Z0-9/-]{4,})",
        r"\b(GCC[-/][A-Z0-9/-]{4,})\b",
    )
    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            return match.group(1).strip()
    return None


def _portal_reports_success(text: str) -> bool:
    return bool(
        re.search(
            r"(?:complaint|grievance).{0,80}(?:successfully\s+)?(?:submitted|registered|lodged)|"
            r"(?:successfully\s+)?(?:submitted|registered).{0,80}(?:complaint|grievance)|"
            r"thank you.{0,80}(?:complaint|grievance)",
            text,
            re.IGNORECASE | re.DOTALL,
        )
    )


async def _page_confirmation(page: Page) -> tuple[str, bool]:
    try:
        text = await page.locator("body").inner_text()
    except PlaywrightError:
        return "", False
    return text, _portal_reports_success(text)


async def _close_browser_session(session: dict[str, Any]) -> None:
    expiry_task = session.get("expiry_task")
    if expiry_task and expiry_task is not asyncio.current_task() and not expiry_task.done():
        expiry_task.cancel()
    try:
        await session["browser"].close()
    except Exception:
        pass
    try:
        await session["playwright"].stop()
    except Exception:
        pass


async def _expire_pending_session(ooruvoice_id: str, expected_session: dict[str, Any]) -> None:
    await asyncio.sleep(PENDING_BROWSER_TTL_SECONDS)
    if ACTIVE_PORTAL_SESSIONS.get(ooruvoice_id) is expected_session:
        ACTIVE_PORTAL_SESSIONS.pop(ooruvoice_id, None)
        await _close_browser_session(expected_session)


async def _finish_session(ooruvoice_id: str, session: dict[str, Any]) -> None:
    if ACTIVE_PORTAL_SESSIONS.get(ooruvoice_id) is session:
        ACTIVE_PORTAL_SESSIONS.pop(ooruvoice_id, None)
    await _close_browser_session(session)


async def close_pending_portal_sessions() -> None:
    """Close visible Playwright windows during FastAPI shutdown."""
    sessions = list(ACTIVE_PORTAL_SESSIONS.values())
    ACTIVE_PORTAL_SESSIONS.clear()
    await asyncio.gather(
        *(_close_browser_session(session) for session in sessions),
        return_exceptions=True,
    )


async def prepare_and_autofill_gov_portal(report_data: dict[str, Any]) -> dict[str, Any]:
    """Open and fill the portal, then pause without clicking its final Submit button."""
    ooruvoice_id = str(report_data.get("ooruvoice_id") or "").strip()
    if not ooruvoice_id:
        return _result("FAILED", "An OoruVoice report ID is required before opening the portal.")
    if len(ooruvoice_id) > 100:
        return _result("FAILED", "The OoruVoice report ID is too long.", ooruvoice_id=ooruvoice_id)
    if ooruvoice_id in ACTIVE_PORTAL_SESSIONS:
        return _result(
            "AWAITING_USER_PERMISSION",
            "A portal window for this report is already open. Inspect it before choosing whether to submit.",
            ooruvoice_id=ooruvoice_id,
            session_id=ACTIVE_PORTAL_SESSIONS[ooruvoice_id].get("session_id"),
        )

    playwright = None
    browser = None
    session_stored = False
    try:
        playwright = await async_playwright().start()
        browser = await playwright.chromium.launch(headless=False)
        page = await browser.new_page()
        page.set_default_timeout(PORTAL_TIMEOUT_MS)
        await page.goto(OFFICIAL_PORTAL_URL, wait_until="domcontentloaded", timeout=PORTAL_TIMEOUT_MS)
        form_url = await _registration_url(page)
        if page.url != form_url:
            await page.goto(form_url, wait_until="domcontentloaded", timeout=PORTAL_TIMEOUT_MS)

        filled = await _fill_report_fields(page, report_data)
        if ooruvoice_id in ACTIVE_PORTAL_SESSIONS:
            return _result(
                "AWAITING_USER_PERMISSION",
                "A portal window for this report is already open. Inspect it before choosing whether to submit.",
                ooruvoice_id=ooruvoice_id,
                session_id=ACTIVE_PORTAL_SESSIONS[ooruvoice_id].get("session_id"),
            )
        challenge = await _verification_challenge(page)
        try:
            forms = page.locator("form")
            if await forms.count():
                await forms.last.scroll_into_view_if_needed()
            else:
                await page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        except PlaywrightError:
            pass

        session_id = str(uuid.uuid4())
        session: dict[str, Any] = {
            "playwright": playwright,
            "browser": browser,
            "page": page,
            "session_id": session_id,
            "ooruvoice_id": ooruvoice_id,
            "filled_fields": filled["filled_fields"],
            "unmatched_fields": filled["unmatched_fields"],
            "created_at": _now_iso(),
            "submit_clicked": False,
        }
        ACTIVE_PORTAL_SESSIONS[ooruvoice_id] = session
        session_stored = True
        session["expiry_task"] = asyncio.create_task(_expire_pending_session(ooruvoice_id, session))

        message = "Official government portal opened and auto-filled. Waiting for your permission to submit."
        if challenge:
            message += f" Complete the visible {challenge} yourself if the portal requests it."
        if filled["unmatched_fields"]:
            message += " Some fields could not be matched automatically; inspect and complete them in the open portal before approving submission."
        return _result(
            "AWAITING_USER_PERMISSION",
            message,
            ooruvoice_id=ooruvoice_id,
            session_id=session_id,
            filled_fields=filled["filled_fields"],
            unmatched_fields=filled["unmatched_fields"],
            verification_required=challenge,
            prepared_at=session["created_at"],
        )
    except ValueError as error:
        return _result("FAILED", str(error), ooruvoice_id=ooruvoice_id)
    except (PlaywrightError, OSError, RuntimeError) as error:
        return _result(
            "FAILED",
            f"The portal could not be prepared safely ({type(error).__name__}). Nothing was submitted.",
            ooruvoice_id=ooruvoice_id,
        )
    except Exception as error:
        return _result(
            "FAILED",
            f"Unexpected portal preparation error ({type(error).__name__}). Nothing was submitted.",
            ooruvoice_id=ooruvoice_id,
        )
    finally:
        if browser is not None and not session_stored:
            session = {"browser": browser, "playwright": playwright}
            await _close_browser_session(session)
        elif playwright is not None and browser is None:
            try:
                await playwright.stop()
            except Exception:
                pass


async def confirm_and_submit_gov_portal(ooruvoice_id: str) -> dict[str, Any]:
    """Submit only after a separate caller explicitly invokes this function."""
    ooruvoice_id = str(ooruvoice_id or "").strip()
    session = ACTIVE_PORTAL_SESSIONS.get(ooruvoice_id)
    if not session:
        return _result(
            "NO_ACTIVE_SESSION",
            "There is no open prepared portal session for this OoruVoice report.",
            ooruvoice_id=ooruvoice_id or None,
        )

    page: Page = session["page"]
    try:
        if page.is_closed():
            await _finish_session(ooruvoice_id, session)
            return _result("FAILED", "The portal window was closed before submission.", ooruvoice_id=ooruvoice_id)

        text, success_text = await _page_confirmation(page)
        reference_id = _reference_from_text(text)
        if reference_id or success_text:
            confirmed_at = _now_iso()
            await _finish_session(ooruvoice_id, session)
            return _result(
                "SUBMITTED_TO_GOV_PORTAL",
                "The portal displayed a submission confirmation." if success_text else "The portal displayed an acknowledgment reference.",
                ooruvoice_id=ooruvoice_id,
                gov_reference_id=reference_id,
                session_id=session.get("session_id"),
                confirmation_timestamp=confirmed_at,
            )

        challenge = await _verification_challenge(page)
        if challenge:
            session["awaiting_verification"] = challenge
            return _result(
                "AWAITING_MANUAL_VERIFICATION",
                f"Complete the {challenge} in the open government portal window yourself, then check again. No challenge was bypassed.",
                ooruvoice_id=ooruvoice_id,
                session_id=session.get("session_id"),
                confirmation_timestamp=_now_iso(),
            )

        invalid_fields = await _has_unfilled_required_fields(page)
        if invalid_fields:
            return _result(
                "NEEDS_USER_INPUT",
                "Complete the highlighted required fields in the open portal window, then approve submission again.",
                ooruvoice_id=ooruvoice_id,
                session_id=session.get("session_id"),
                missing_fields=invalid_fields,
            )

        if session.get("submit_clicked"):
            return _result(
                "AWAITING_PORTAL_CONFIRMATION",
                "The submit button was already clicked once. Check the open portal window; it was not clicked again to avoid a duplicate complaint.",
                ooruvoice_id=ooruvoice_id,
                session_id=session.get("session_id"),
                confirmation_timestamp=_now_iso(),
            )

        submit_button = await _submit_button(page)
        if submit_button is None:
            return _result(
                "NEEDS_USER_INPUT",
                "A portal Submit button could not be identified safely. Review the open window and complete the next step yourself.",
                ooruvoice_id=ooruvoice_id,
                session_id=session.get("session_id"),
            )

        # This is the only final-submit click in the service. The API caller must
        # make a separate confirm request after displaying the prepared details.
        session["submit_clicked"] = True
        await submit_button.click()
        await page.wait_for_timeout(2500)
        text, success_text = await _page_confirmation(page)
        reference_id = _reference_from_text(text)
        if reference_id or success_text:
            confirmed_at = _now_iso()
            await _finish_session(ooruvoice_id, session)
            return _result(
                "SUBMITTED_TO_GOV_PORTAL",
                "The portal displayed a submission confirmation." if success_text else "The portal displayed an acknowledgment reference.",
                ooruvoice_id=ooruvoice_id,
                gov_reference_id=reference_id,
                session_id=session.get("session_id"),
                confirmation_timestamp=confirmed_at,
            )

        challenge = await _verification_challenge(page)
        if challenge:
            session["awaiting_verification"] = challenge
            return _result(
                "AWAITING_MANUAL_VERIFICATION",
                f"The portal now requires {challenge}. Complete it yourself in the open browser window, then check the report again.",
                ooruvoice_id=ooruvoice_id,
                session_id=session.get("session_id"),
                confirmation_timestamp=_now_iso(),
            )

        return _result(
            "AWAITING_PORTAL_CONFIRMATION",
            "The portal did not show a clear acknowledgment. Inspect the open browser window; no filing success was assumed.",
            ooruvoice_id=ooruvoice_id,
            session_id=session.get("session_id"),
            confirmation_timestamp=_now_iso(),
        )
    except PlaywrightError as error:
        if page.is_closed():
            await _finish_session(ooruvoice_id, session)
            return _result("FAILED", "The portal window closed before confirmation could be checked.", ooruvoice_id=ooruvoice_id)
        return _result(
            "AWAITING_PORTAL_CONFIRMATION",
            f"The portal response could not be read safely ({type(error).__name__}). Inspect the open browser window.",
            ooruvoice_id=ooruvoice_id,
            session_id=session.get("session_id"),
            confirmation_timestamp=_now_iso(),
        )
    except Exception as error:
        return _result(
            "FAILED",
            f"Unexpected confirmation error ({type(error).__name__}). Check the open portal window before retrying.",
            ooruvoice_id=ooruvoice_id,
            session_id=session.get("session_id"),
        )


async def cancel_gov_portal_session(ooruvoice_id: str) -> dict[str, Any]:
    """Close a prepared portal window when the citizen declines to continue."""
    ooruvoice_id = str(ooruvoice_id or "").strip()
    session = ACTIVE_PORTAL_SESSIONS.pop(ooruvoice_id, None)
    if not session:
        return _result(
            "NO_ACTIVE_SESSION",
            "There is no open prepared portal window to cancel.",
            ooruvoice_id=ooruvoice_id or None,
        )
    await _close_browser_session(session)
    return _result(
        "CANCELLED",
        "The prepared portal window was closed. No further submit action was taken.",
        ooruvoice_id=ooruvoice_id,
        session_id=session.get("session_id"),
    )
