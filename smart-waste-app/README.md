# Smart Waste Management System (REMASAB case study)

Web app (installable as a phone app) with three parts:

| Folder | What it is | Tech |
|---|---|---|
| `frontend/` | Citizen portal, admin dashboard, driver view | React, Vite, React Router, Leaflet, Recharts |
| `backend/` | REST API, simulated sensors, routing, auth | Node.js, Express, JWT, Multer |
| `ml-service/` | Overflow prediction service | Python, Flask, scikit-learn |

## 1. What to install

- Node.js 18 or newer (https://nodejs.org) - includes npm
- Python 3.10 or newer (https://python.org)
- Git (optional, for GitHub)

## 2. Run it (three terminals)

**Terminal 1 - prediction service**
```bash
cd ml-service
python -m venv venv
# Windows:  venv\Scripts\activate      Mac/Linux:  source venv/bin/activate
pip install -r requirements.txt
python app.py            # first start trains the model (about 10-20 s), then listens on port 8000
```

**Terminal 2 - backend**
```bash
cd backend
npm install
cp .env.example .env     # Windows: copy .env.example .env   (then set JWT_SECRET)
npm run seed             # creates 2 zones, 30 bins, demo users, 3 days of sensor history
npm run dev              # API on http://localhost:5000
```

**Terminal 3 - frontend**
```bash
cd frontend
npm install
npm run dev              # open http://localhost:5173
```

Demo accounts created by `npm run seed` (change before any real use):

| Role | Email | Password |
|---|---|---|
| Admin | admin@remasab.test | admin123 |
| Driver | driver@remasab.test | driver123 |
| Citizen | citizen@remasab.test | citizen123 |

Create more admin/driver accounts: `npm run create-user -- "Full Name" email password driver`

If the Python service is not running, the backend still works and uses a simple fallback estimate
(the admin Routes page tells you when this happens).

## 3. Try the full workflow

1. Log in as **admin**. The dashboard shows bin levels; the simulator adds one simulated hour every 15 s
   (use "+24 hours" to speed up).
2. **Routes** page: choose a zone, "Run prediction", then "Generate route". Assign it to the driver.
3. Log in as **driver** (another browser/profile): open the route, tap "Mark collected" at each stop.
   The bin is emptied in the simulation and open complaints for it are resolved.
4. Log in as **citizen**: view the map, report a problem with a photo, request a pickup, track status.

## 4. How the pieces connect

```
React app  --/api-->  Express API  --HTTP-->  Flask prediction service
                          |
                          +-- JSON file store (default)  or  Firestore
                          +-- Sensor simulator (setInterval)
                          +-- Routing (nearest neighbour + 2-opt, optional OSRM distances)
```

Main endpoints: `POST /api/auth/register|login`, `GET /api/bins`, `GET /api/predictions`,
`POST /api/routes/generate`, `PATCH /api/routes/:id/assign`, `PATCH /api/routes/:id/stops/:stopId`,
`POST /api/complaints` (multipart, optional image), `POST /api/pickups`, `GET /api/reports/summary`,
`POST /api/simulator/step`.

## 5. Settings you may change (`backend/.env`)

| Variable | Meaning |
|---|---|
| `FLAG_THRESHOLD` | Predicted fill (%) at which a bin is flagged (default 75) |
| `SIM_INTERVAL_MS` | Real milliseconds per simulated hour (default 15000) |
| `OSRM_URL` | Set to use real road distances (e.g. a public OSRM server for light testing) |
| `DB_DRIVER` | `json` (default) or `firestore` |

## 6. Using Firestore instead of the JSON file (optional)

1. Create a Firebase project and a Firestore database (https://console.firebase.google.com).
2. Project settings > Service accounts > Generate new private key; save it as `backend/serviceAccountKey.json`.
3. In `backend/.env` set `DB_DRIVER=firestore`, run `npm install firebase-admin`, then `npm run seed`.

The Firestore driver implements the same interface as the JSON store but has been written, not tested,
so test it before relying on it.

## 7. Putting it online (free tiers)

- **ML service and backend:** Render or Railway. Start commands: `python app.py` and `npm start`.
  Set `JWT_SECRET`, `ML_URL` (the ML service address) and `CLIENT_ORIGIN` (the frontend address).
- **Frontend:** Vercel or Netlify. Build command `npm run build`, output folder `dist`.
  Set `VITE_API_URL` to the backend address.
- Free hosts can erase files on restart. The JSON store and uploaded photos would be lost, so for a
  public demo use Firestore and a hosted image store (for example Firebase Storage or Cloudinary).
- Free hosts also sleep when idle, so the first request after a pause can be slow.

## 8. Using your real REMASAB zone

Edit the coordinates in `backend/scripts/seed.js` (they are illustrative points near Kano) or add real
bins and zones from the admin Bins page. When you have real sensor readings, post them into the
`readings` collection and replace `train_model()` in `ml-service/app.py` with training on that data.

## 9. Known limits

- Sensors are simulated; no hardware code is included.
- The code was syntax-checked and the prediction, routing and simulation logic was run against the
  Python service, but the Express routes and the browser screens were not run end to end by the author
  of this starter. Expect to fix small bugs on first run.
- Basic security only (hashed passwords, JWT, role checks). Add rate limiting, HTTPS and input
  hardening before any public launch.
