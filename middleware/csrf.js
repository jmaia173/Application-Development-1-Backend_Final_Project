// CSRF defense for a token-in-header API.
// Browsers never attach an Authorization header automatically, so classic CSRF
// does not apply. As defense in depth, every state-changing request must carry a
// custom header. Custom headers trigger a CORS preflight, which only our
// allowed origins can pass, so a forged cross-site form or request is rejected.
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

const requireCsrfHeader = (req, res, next) => {
  if (SAFE_METHODS.includes(req.method)) return next();
  if (req.get('X-Requested-With') !== 'pitchboard') {
    return res.status(403).json({ error: 'Missing or invalid CSRF header' });
  }
  next();
};

module.exports = requireCsrfHeader;
