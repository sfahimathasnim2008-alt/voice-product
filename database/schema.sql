CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(64) UNIQUE NOT NULL,
    name VARCHAR(120) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS locations (
    id SERIAL PRIMARY KEY,
    address_text VARCHAR(255) NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    user_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reports (
    id VARCHAR(32) PRIMARY KEY,
    category_id INTEGER REFERENCES categories(id),
    location_id INTEGER REFERENCES locations(id),
    language VARCHAR(32) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'submitted',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS status_updates (
    id SERIAL PRIMARY KEY,
    report_id VARCHAR(32) NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    status VARCHAR(32) NOT NULL,
    note TEXT,
    updated_by VARCHAR(64) NOT NULL DEFAULT 'system',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS issue_groups (
    id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    category_id INTEGER REFERENCES categories(id),
    review_status VARCHAR(32) NOT NULL DEFAULT 'suggested',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS report_group_links (
    report_id VARCHAR(32) NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    group_id INTEGER NOT NULL REFERENCES issue_groups(id) ON DELETE CASCADE,
    review_status VARCHAR(32) NOT NULL DEFAULT 'suggested',
    reviewed_by VARCHAR(64),
    reviewed_at TIMESTAMPTZ,
    PRIMARY KEY (report_id, group_id)
);

INSERT INTO categories (slug, name, description)
VALUES
    ('pothole', 'Road Pothole / Damage', 'Potholes or damaged road surface'),
    ('garbage', 'Garbage Overflow', 'Uncollected or overflowing waste'),
    ('water_leakage', 'Water Leakage', 'Pipe leak or water wastage'),
    ('streetlight', 'Broken Streetlight', 'Non-working or dim streetlight'),
    ('drainage', 'Blocked Drainage', 'Clogged drain or waterlogging'),
    ('other', 'Other Civic Issue', 'Other local community issue')
ON CONFLICT (slug) DO NOTHING;
