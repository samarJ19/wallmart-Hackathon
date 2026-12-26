const { getAuth } = require("@clerk/express");

const { UnauthorizedError } = require("../errors/AppError");

// Clerk's requireAuth() redirects unauthenticated requests to a sign-in page,
// which breaks JSON API clients. This returns a 401 instead.
const requireAuth = () => (req, res, next) => {
  const { userId } = getAuth(req);
  if (!userId) {
    return next(new UnauthorizedError("Authentication required"));
  }
  next();
};

module.exports = { requireAuth };
