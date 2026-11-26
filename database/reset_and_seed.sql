BEGIN;

TRUNCATE TABLE
    report_group_links,
    issue_groups,
    status_updates,
    reports,
    locations
RESTART IDENTITY CASCADE;

INSERT INTO categories (slug, name, description)
VALUES
    ('pothole', 'Road Pothole / Damage', 'Potholes or damaged road surface'),
    ('garbage', 'Garbage Overflow', 'Uncollected or overflowing waste'),
    ('water_leakage', 'Water Leakage', 'Pipe leak or water wastage'),
    ('streetlight', 'Broken Streetlight', 'Non-working or dim streetlight'),
    ('drainage', 'Blocked Drainage', 'Clogged drain or waterlogging'),
    ('other', 'Other Civic Issue', 'Other local community issue')
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description;

INSERT INTO locations (address_text, user_confirmed)
VALUES
    ('DEMO: Anna Nagar, 2nd Avenue, Chennai', TRUE),
    ('DEMO: Anna Nagar, 2nd Avenue near bus stop, Chennai', TRUE),
    ('DEMO: T. Nagar, Usman Road, Chennai', TRUE),
    ('DEMO: Mylapore, Luz Corner, Chennai', TRUE),
    ('DEMO: Velachery, Vijaya Nagar, Chennai', TRUE),
    ('DEMO: George Town, Mint Street, Chennai', TRUE);

INSERT INTO reports (id, category_id, location_id, language, description, status)
SELECT seed.report_id, c.id, l.id, seed.language, seed.description, seed.status
FROM (VALUES
    ('RPT-DEMO-0001', 'water_leakage', 'DEMO: Anna Nagar, 2nd Avenue, Chennai', 'en', 'DEMO: Water leaking from a cracked pipe beside the Anna Nagar 2nd Avenue bus stop.', 'under_review'),
    ('RPT-DEMO-0002', 'water_leakage', 'DEMO: Anna Nagar, 2nd Avenue near bus stop, Chennai', 'ta', 'DEMO: அண்ணா நகர் இரண்டாவது அவென்யூ பேருந்து நிறுத்தம் அருகே குழாயில் தண்ணீர் கசிகிறது.', 'submitted'),
    ('RPT-DEMO-0003', 'pothole', 'DEMO: T. Nagar, Usman Road, Chennai', 'en', 'DEMO: A deep pothole is slowing traffic on Usman Road in T. Nagar.', 'submitted'),
    ('RPT-DEMO-0004', 'garbage', 'DEMO: Mylapore, Luz Corner, Chennai', 'ta', 'DEMO: லஸ் கார்னர் அருகே குப்பைத் தொட்டி நிரம்பி சாலை ஓரத்தில் குப்பை கிடக்கிறது.', 'noted'),
    ('RPT-DEMO-0005', 'streetlight', 'DEMO: Velachery, Vijaya Nagar, Chennai', 'hi', 'DEMO: वेलाचेरी के विजया नगर में गली की स्ट्रीट लाइट कई रातों से बंद है।', 'submitted'),
    ('RPT-DEMO-0006', 'drainage', 'DEMO: George Town, Mint Street, Chennai', 'hi', 'DEMO: जॉर्ज टाउन की मिंट स्ट्रीट पर नाली जाम है और बारिश का पानी जमा है।', 'under_review')
) AS seed(report_id, category_slug, address_text, language, description, status)
JOIN categories c ON c.slug = seed.category_slug
JOIN locations l ON l.address_text = seed.address_text;

INSERT INTO status_updates (report_id, status, note, updated_by)
VALUES
    ('RPT-DEMO-0001', 'submitted', 'DEMO: Report submitted by resident.', 'system'),
    ('RPT-DEMO-0001', 'under_review', 'DEMO: Assigned for water department inspection.', 'demo-reviewer'),
    ('RPT-DEMO-0002', 'submitted', 'DEMO: Report submitted by resident.', 'system'),
    ('RPT-DEMO-0003', 'submitted', 'DEMO: Report submitted by resident.', 'system'),
    ('RPT-DEMO-0004', 'noted', 'DEMO: Report logged for the next sanitation round.', 'demo-reviewer'),
    ('RPT-DEMO-0005', 'submitted', 'DEMO: Report submitted by resident.', 'system'),
    ('RPT-DEMO-0006', 'submitted', 'DEMO: Report submitted by resident.', 'system'),
    ('RPT-DEMO-0006', 'under_review', 'DEMO: Drainage team notified for inspection.', 'demo-reviewer');

COMMIT;
