const express = require('express');
const router = express.Router();
const { sequelize, Game, GameReport, User } = require('../database');
const { isAdmin, isAdminOrCoach } = require('../middleware/auth');

const STATUSES = ['pending', 'approved', 'rejected'];
const MAX_NOTES_LENGTH = 500;

const isScore = (value) => Number.isInteger(value) && value >= 0;

const reportInclude = [
  {
    model: Game,
    as: 'game',
    include: [
      { association: 'homeTeam', attributes: ['id', 'name'] },
      { association: 'awayTeam', attributes: ['id', 'name'] }
    ]
  },
  { model: User, as: 'reporter', attributes: ['id', 'name'] }
];

// POST /reports - coach or admin submits a result report (starts as pending)
router.post('/', isAdminOrCoach, async (req, res) => {
  try {
    const { gameId, homeScore, awayScore, notes } = req.body;

    if (!Number.isInteger(gameId) || gameId < 1) {
      return res.status(400).json({ error: 'Validation error', details: 'gameId must be a valid game id' });
    }
    if (!isScore(homeScore) || !isScore(awayScore)) {
      return res.status(400).json({ error: 'Validation error', details: 'Scores must be whole numbers of 0 or more' });
    }
    if (notes !== undefined && notes !== null &&
        (typeof notes !== 'string' || notes.length > MAX_NOTES_LENGTH)) {
      return res.status(400).json({
        error: 'Validation error',
        details: `Notes must be text of ${MAX_NOTES_LENGTH} characters or fewer`
      });
    }

    const game = await Game.findByPk(gameId);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    const today = new Date().toISOString().split('T')[0];
    if (new Date(game.date).toISOString().split('T')[0] > today) {
      return res.status(400).json({ error: 'Validation error', details: 'Cannot report a result for a future game' });
    }

    const report = await GameReport.create({
      gameId,
      reporterId: req.user.id,
      homeScore,
      awayScore,
      notes: notes ? notes.trim() : null
    });
    res.status(201).json(report);
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit report' });
  }
});

// GET /reports - admins see all reports, coaches see only their own
router.get('/', isAdminOrCoach, async (req, res) => {
  try {
    const where = {};
    if (req.user.role !== 'admin') where.reporterId = req.user.id;
    if (req.query.status) {
      if (!STATUSES.includes(req.query.status)) {
        return res.status(400).json({ error: 'Status must be pending, approved, or rejected' });
      }
      where.status = req.query.status;
    }
    const reports = await GameReport.findAll({
      where,
      include: reportInclude,
      order: [['createdAt', 'DESC']]
    });
    res.status(200).json(reports);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve reports' });
  }
});

// Shared by approve and reject. Approving also updates the game, in one transaction.
async function review(req, res, status) {
  try {
    const result = await sequelize.transaction(async (transaction) => {
      const report = await GameReport.findByPk(req.params.id, { transaction });
      if (!report) return { code: 404, body: { error: 'Report not found' } };
      if (report.status !== 'pending') {
        return { code: 409, body: { error: `Report already ${report.status}` } };
      }

      if (status === 'approved') {
        const game = await Game.findByPk(report.gameId, { transaction });
        if (!game) return { code: 404, body: { error: 'Game not found' } };
        await game.update(
          { homeScore: report.homeScore, awayScore: report.awayScore },
          { transaction }
        );
      }

      await report.update(
        { status, reviewerId: req.user.id, reviewedAt: new Date() },
        { transaction }
      );
      return { code: 200, body: report };
    });
    res.status(result.code).json(result.body);
  } catch (err) {
    res.status(500).json({ error: 'Failed to review report' });
  }
}

// PUT /reports/:id/approve - admin only; updates the real game's scores
router.put('/:id/approve', isAdmin, (req, res) => review(req, res, 'approved'));

// PUT /reports/:id/reject - admin only; game is left unchanged
router.put('/:id/reject', isAdmin, (req, res) => review(req, res, 'rejected'));

module.exports = router;
