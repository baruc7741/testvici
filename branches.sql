BEGIN IMMEDIATE;
CREATE TABLE branches(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, address TEXT NOT NULL DEFAULT '');
INSERT INTO branches(name) VALUES ('Centro'),('Norte');
ALTER TABLE users ADD COLUMN branch INTEGER REFERENCES branches;
UPDATE users SET branch=1 WHERE role='barber';
UPDATE users SET branch=2 WHERE login='barbero3' AND role='barber' AND NOT EXISTS(SELECT 1 FROM appointments WHERE barber=users.id);
ALTER TABLE appointments ADD COLUMN branch INTEGER REFERENCES branches;
UPDATE appointments SET branch=1;
CREATE TABLE appointment_items(
 appointment INTEGER REFERENCES appointments ON DELETE CASCADE,
 service INTEGER REFERENCES services,
 name TEXT NOT NULL, price INTEGER NOT NULL, minutes INTEGER NOT NULL,
 PRIMARY KEY(appointment,service)
);
INSERT INTO appointment_items SELECT id,service,title,price,end-start FROM appointments WHERE service IS NOT NULL;
UPDATE services SET name='Corte de pelo' WHERE id=1 AND name='Corte clásico' AND NOT EXISTS(SELECT 1 FROM services WHERE name='Corte de pelo');
WITH extra(name,price,minutes) AS (VALUES ('Tinte',450,60),('Limpieza facial',300,30),('Ondulación',550,90),('Perfilado de cejas',100,15))
INSERT INTO services(name,price,minutes,cut)
SELECT name,price,minutes,0 FROM extra WHERE NOT EXISTS(SELECT 1 FROM services s WHERE s.name=extra.name COLLATE NOCASE);
COMMIT;
