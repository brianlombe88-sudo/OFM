const express = require('express');
const router = express.Router();
const { getPublicProfile, toggleFollow } = require('../controllers/socialController');
const { auth } = require('../middleware/auth');

router.get('/:id', getPublicProfile);
router.post('/:id/follow', auth, toggleFollow);

module.exports = router;
