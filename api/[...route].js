import { handle } from './_lib/router.js';

// /api/state, /api/glass, /api/meal, ... (rutas de un solo nivel)
export default (req, res) => handle(req, res);
