PRAGMA foreign_keys=OFF;
BEGIN IMMEDIATE;
CREATE TABLE expanded_users(
 id INTEGER PRIMARY KEY,name TEXT,login TEXT UNIQUE,hash TEXT,
 role TEXT CHECK(role IN ('admin','barber','client','cashier')),
 active INTEGER DEFAULT 1,days TEXT DEFAULT '1234567',start INTEGER DEFAULT 540,
 end INTEGER DEFAULT 1200,rate INTEGER DEFAULT 40,branch INTEGER REFERENCES branches,
 photo TEXT
);
INSERT INTO expanded_users(id,name,login,hash,role,active,days,start,end,rate,branch)
 SELECT id,name,login,hash,role,active,days,start,end,rate,branch FROM users;
DROP TABLE users;
ALTER TABLE expanded_users RENAME TO users;
ALTER TABLE appointments ADD COLUMN legacy INTEGER DEFAULT 0;
UPDATE appointments SET legacy=1 WHERE status='Completada' AND service IS NOT NULL;
ALTER TABLE services ADD COLUMN photo TEXT;
CREATE TABLE photos(id TEXT PRIMARY KEY, jpeg BLOB NOT NULL);
ALTER TABLE movements ADD COLUMN seller INTEGER REFERENCES users;
ALTER TABLE movements ADD COLUMN reference TEXT;
CREATE UNIQUE INDEX movement_reference ON movements(reference);
CREATE TABLE receipts(
 id INTEGER PRIMARY KEY,reference TEXT UNIQUE NOT NULL,
 appointment INTEGER UNIQUE REFERENCES appointments,operator INTEGER NOT NULL REFERENCES users,
 barber INTEGER NOT NULL REFERENCES users,branch INTEGER REFERENCES branches,
 day TEXT NOT NULL,minute INTEGER NOT NULL,name TEXT,items TEXT NOT NULL,
 price REAL NOT NULL CHECK(price>=0),rate INTEGER,cut INTEGER,method TEXT NOT NULL
);
INSERT INTO products(name,stock,minimum,price)
SELECT 'Cera de peinado',10,3,55 WHERE NOT EXISTS(SELECT 1 FROM products WHERE name='Cera de peinado');
INSERT INTO products(name,stock,minimum,price)
SELECT 'Shampoo',12,3,60 WHERE NOT EXISTS(SELECT 1 FROM products WHERE name='Shampoo');
COMMIT;
PRAGMA foreign_keys=ON;
