# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Implement each capability as a React route/component in `octofit-tracker/frontend/src`. Use the shared API client for fetches and render accessible loading, success, empty, and error states. Start with each route's required data, then add Bootstrap presentation without changing API responsibilities.
- Logic tier decision: Keep Express routes thin and put validation and business behavior in explicit service functions in `octofit-tracker/backend/src/services/octofitService.ts`. Preserve `/api/*` boundaries, return deliberate 4xx responses for invalid input, and avoid authentication.
- Data tier decision: Complete Mongoose schemas in `octofit-tracker/backend/src/models` with required fields and member defaults, then preserve the existing idempotent seed behavior. The seed must retain unrelated data and reconcile fixture membership.
- Activity tracking approach: Validate `userId`, `teamId`, `type`, and `minutes`; require well-formed IDs and existing user/team records. Compute positive points from submitted activity data, set `occurredAt`, and return deliberate 4xx responses instead of Mongoose cast errors.
- Team management approach: Require a team name and mascot while defaulting members to an empty array. Validate team input before creation and list teams with their member IDs.
- Leaderboard approach: Aggregate activity `points` by team, sort teams by descending total points, and assign a 1-based rank. Return `teamName`, `totalPoints`, and `rank`.
- Workout suggestions approach: Find the user by email and match workouts to the user's fitness goal or recent activity type. Include a human-readable `reason` that explains the match and return a deliberate 4xx when the email is unknown.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
-  Purpose: Verify Mongoose validation, the four model contracts, and idempotent seed behavior while preserving unrelated data.
-  Meaning of failure: Schema requirements or seed/upsert membership behavior are incomplete.
- API command: `npm run test:api --prefix octofit-tracker/backend`
-  Purpose: Verify activity and team routes, invalid-input responses, leaderboard aggregation, and workout matching.
-  Meaning of failure: A logic-tier service or route contract is incomplete or returns the wrong shape/status.
- Frontend command: `npm test --prefix octofit-tracker/frontend`
-  Purpose: Verify route rendering and accessible loading, empty, success, and error states for all four capabilities.
-  Meaning of failure: A presentation component or shared API behavior does not satisfy the frontend contract.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
-  Purpose: Confirm the backend TypeScript implementation type-checks.
-  Meaning of failure: Types or imports in the completed data and logic tiers need correction.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
-  Purpose: Confirm the React/TypeScript implementation builds and bundles successfully.
-  Meaning of failure: Frontend component types, imports, or API usage need correction.
