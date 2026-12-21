# HomeoRemedica API

The API behind HomeoRemedica, powered by HomoeoLM-1. It pairs an OpenRouter executive model with the fine-tuned Gemma 3 1B memory model served from Cloud Run to answer case histories, remedy comparisons, and symptom queries across five classical homoeopathic texts by Allen, Boenninghausen, Boericke, Boger, and Kent. Historical reference only; not medical advice.

The live API runs on Cloud Run in `asia-south1`, and the routes and request shapes live in [src/app.ts](src/app.ts) and [src/contracts.ts](src/contracts.ts). Clients can request `fast` mode for single-round refinement or `deep` mode for multi-round differential and cross-book verification, receiving streamed progress updates and markdown replies with books cited by name in prose rather than passage excerpts.

## Setup and Running

Requires Node.js 22.18+ (24 recommended), an OpenRouter API key, and a running HomoeoLM-1 Memory Model endpoint. Copy `.env.example` to `.env`, set `OPENROUTER_API_KEY`, `MEMO_MEMORY_URL`, and optionally `MEMO_MEMORY_API_KEY`, then install dependencies with `npm ci`. See [src/runtime.ts](src/runtime.ts) for all supported environment variables, including Firebase settings for accounts and saved chats.

Run `npm run dev` or `npm start` to listen on `http://127.0.0.1:8000`, and check `GET /api/health` to verify the server is up. Run `npm run check` to type-check and run the unit tests without external services or keys. For client end-to-end tests, `node e2e/server.ts` serves scripted answers on port 8100 alongside the Firebase Auth and Firestore emulators configured in `e2e/firebase.json`.

## Deploy

Deploys run via `npm run deploy` for production (`homeoremedica`) and `GCP_PROJECT=homeoremedica-dev-1 npm run deploy` for dev, or through the GitHub Actions workflows in `.github/workflows/`. Store `OPENROUTER_API_KEY` and `MEMO_MEMORY_API_KEY` in Secret Manager and pass `MEMO_MEMORY_URL` as a plain environment variable alongside Firebase and CORS settings. Before shipping a breaking API change to older Android builds, raise `MIN_ANDROID_VERSION_CODE` on the Cloud Run service.

## License

Software and documentation are licensed under [MIT](LICENSE).
