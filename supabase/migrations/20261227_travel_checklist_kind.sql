-- Checklist indipendente per viaggi in auto e aereo.
-- Eseguire una volta in Supabase SQL Editor. Non modifica le spunte né le policy RLS.
BEGIN;

ALTER TABLE public.travel_checklist_sections
  ADD COLUMN IF NOT EXISTS checklist_kind text NOT NULL DEFAULT 'moto'
  CHECK (checklist_kind IN ('moto', 'travel')),
  ADD COLUMN IF NOT EXISTS checklist_scope text NOT NULL DEFAULT 'all'
  CHECK (checklist_scope IN ('all', 'auto', 'plane'));

-- Se la checklist Auto e aereo esiste, non duplicare le voci.
WITH seed_sections(title, position) AS (
  VALUES
    ('Documenti e prenotazioni', 10),
    ('Soldi e pagamenti', 20),
    ('Abbigliamento e accessori', 30),
    ('Igiene e salute', 40),
    ('Elettronica e fotografia', 50),
    ('Solo per viaggi in auto', 60),
    ('Solo per viaggi in aereo', 70),
    ('Prima di uscire di casa', 80)
), inserted_sections AS (
  INSERT INTO public.travel_checklist_sections (title, position, checklist_kind, checklist_scope)
  SELECT title, position, 'travel', CASE title
    WHEN 'Solo per viaggi in auto' THEN 'auto'
    WHEN 'Solo per viaggi in aereo' THEN 'plane'
    ELSE 'all' END
  FROM seed_sections
  WHERE NOT EXISTS (
    SELECT 1 FROM public.travel_checklist_sections WHERE checklist_kind = 'travel'
  )
  RETURNING id, title
), seed_items(section_title, text, is_essential, position) AS (
  VALUES
    ('Documenti e prenotazioni', 'Carta d’identità / passaporto validi', true, 10),
    ('Documenti e prenotazioni', 'Visti e autorizzazioni per il Paese di destinazione (se necessari)', true, 20),
    ('Documenti e prenotazioni', 'Prenotazioni hotel e riferimenti', true, 30),
    ('Documenti e prenotazioni', 'Assicurazione viaggio / sanitaria (se prevista)', true, 40),
    ('Documenti e prenotazioni', 'Copie offline dei documenti e delle prenotazioni', false, 50),
    ('Documenti e prenotazioni', 'Patente e patente internazionale (se richieste)', false, 60),
    ('Soldi e pagamenti', 'Carte di pagamento', true, 10),
    ('Soldi e pagamenti', 'Contanti e valuta locale', false, 20),
    ('Soldi e pagamenti', 'Carta di riserva', false, 30),
    ('Soldi e pagamenti', 'Verifica limiti e utilizzo carte all’estero', false, 40),
    ('Abbigliamento e accessori', 'Intimo e calze', false, 10),
    ('Abbigliamento e accessori', 'Magliette e camicie', false, 20),
    ('Abbigliamento e accessori', 'Pantaloni e bermuda', false, 30),
    ('Abbigliamento e accessori', 'Abbigliamento per la sera', false, 40),
    ('Abbigliamento e accessori', 'Felpa / giacca', false, 50),
    ('Abbigliamento e accessori', 'Scarpe comode e di ricambio', false, 60),
    ('Abbigliamento e accessori', 'Pigiama', false, 70),
    ('Abbigliamento e accessori', 'Costume da bagno e ciabatte', false, 80),
    ('Abbigliamento e accessori', 'Occhiali da sole e cappellino', false, 90),
    ('Abbigliamento e accessori', 'Sacchetto per biancheria sporca', false, 100),
    ('Igiene e salute', 'Medicinali personali e prescrizioni (se necessarie)', true, 10),
    ('Igiene e salute', 'Spazzolino e dentifricio', false, 20),
    ('Igiene e salute', 'Prodotti per igiene personale', false, 30),
    ('Igiene e salute', 'Rasoio e accessori', false, 40),
    ('Igiene e salute', 'Kit di primo soccorso', false, 50),
    ('Igiene e salute', 'Protezione solare e repellente (se utili)', false, 60),
    ('Elettronica e fotografia', 'Telefono e caricabatterie', true, 10),
    ('Elettronica e fotografia', 'Apple Watch e caricabatterie', false, 20),
    ('Elettronica e fotografia', 'Power bank e cavi', false, 30),
    ('Elettronica e fotografia', 'Adattatore da viaggio', false, 40),
    ('Elettronica e fotografia', 'Auricolari', false, 50),
    ('Elettronica e fotografia', 'Kindle e cavo', false, 60),
    ('Elettronica e fotografia', 'Fotocamera Fujifilm, batterie e schede SD', false, 70),
    ('Elettronica e fotografia', 'Insta360, batterie, schede e accessori', false, 80),
    ('Elettronica e fotografia', 'eSIM / roaming e mappe offline', false, 90),
    ('Solo per viaggi in auto', 'Controllo pneumatici e liquidi', false, 10),
    ('Solo per viaggi in auto', 'Carburante / ricarica', false, 20),
    ('Solo per viaggi in auto', 'Patente, libretto e assicurazione auto', true, 30),
    ('Solo per viaggi in auto', 'Dotazioni obbligatorie per i Paesi attraversati', false, 40),
    ('Solo per viaggi in auto', 'Pedaggi, vignette e zone a traffico limitato', false, 50),
    ('Solo per viaggi in auto', 'Navigatore e supporto telefono', false, 60),
    ('Solo per viaggi in auto', 'Cavo di ricarica auto', false, 70),
    ('Solo per viaggi in aereo', 'Biglietti e carte d’imbarco', true, 10),
    ('Solo per viaggi in aereo', 'Check-in online', false, 20),
    ('Solo per viaggi in aereo', 'Verifica peso, misure e limiti dei bagagli', false, 30),
    ('Solo per viaggi in aereo', 'Verifica regole su liquidi, batterie e power bank', false, 40),
    ('Solo per viaggi in aereo', 'Etichette bagagli', false, 50),
    ('Solo per viaggi in aereo', 'Trasferimento o parcheggio aeroporto', false, 60),
    ('Solo per viaggi in aereo', 'Documenti e medicinali nel bagaglio a mano', false, 70),
    ('Prima di uscire di casa', 'Chiavi di casa', true, 10),
    ('Prima di uscire di casa', 'Controllare porte, finestre e garage', true, 20),
    ('Prima di uscire di casa', 'Attivare l’allarme di casa', false, 30),
    ('Prima di uscire di casa', 'Spegnere apparecchi non necessari', false, 40),
    ('Prima di uscire di casa', 'Controllare rifiuti e frigorifero', false, 50),
    ('Prima di uscire di casa', 'Organizzare cura di casa e animali (se necessario)', false, 60)
)
INSERT INTO public.travel_checklist_items (section_id, text, is_essential, is_completed, position)
SELECT s.id, i.text, i.is_essential, false, i.position
FROM seed_items i JOIN inserted_sections s ON s.title = i.section_title;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- Verifica i capitoli e le voci di entrambe le checklist.
SELECT s.checklist_kind, count(DISTINCT s.id) AS capitoli, count(i.id) AS voci
FROM public.travel_checklist_sections s
LEFT JOIN public.travel_checklist_items i ON i.section_id = s.id
GROUP BY s.checklist_kind ORDER BY s.checklist_kind;
