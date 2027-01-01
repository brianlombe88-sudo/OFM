// Feature-specific verification gate. The canonical auth middleware remains the source of identity.
const requireAccountVerification = (req, res, next) => {
  const user = req.user;
  if (!user) return res.status(401).json({ message: 'Authentication required.' });
  if (user.role === 'marketeer' && user.isFacilityAgent === true) {
    return res.status(403).json({ message: 'Facility-agent accounts use the facility operations workspace, not seller listing services.' });
  }
  if (user.role === 'farmer' && (!user.isIdVerified || !user.isFarmVerified)) {
    return res.status(403).json({ message: 'Your identity and farm must be verified before using farmer services.' });
  }
  if (user.role === 'transporter' && !user.isIdVerified) {
    return res.status(403).json({ message: 'Your identity must be verified before using transporter services.' });
  }
  return next();
};

module.exports = { requireAccountVerification };
