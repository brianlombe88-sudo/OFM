const express = require('express');
const router = express.Router();
const { getPublicProfile, getCommunityDirectory, toggleFollow } = require('../controllers/socialController');
const { auth } = require('../middleware/auth');

router.get('/directory/:role', getCommunityDirectory);
router.get('/:id', getPublicProfile);
router.post('/:id/follow', auth, toggleFollow);

module.exports = router;
