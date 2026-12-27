const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const { listOffers, createOffer, respondToOffer } = require('../controllers/offerController');
router.use(auth);
router.get('/', listOffers);
router.post('/', createOffer);
router.patch('/:id/respond', respondToOffer);
module.exports = router;
