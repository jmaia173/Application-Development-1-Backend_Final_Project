const { Sequelize } = require('sequelize');
const path = require('path');

const isTest = process.env.NODE_ENV === 'test';

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: isTest ? ':memory:' : path.join(__dirname, 'database.sqlite'),
  logging: false
});

const User = require('./models/User')(sequelize);
const Team = require('./models/Team')(sequelize);
const Player = require('./models/Player')(sequelize);
const Game = require('./models/Game')(sequelize);
const GameReport = require('./models/GameReport')(sequelize);

User.hasMany(Team, { foreignKey: 'coachId', as: 'teams' });
Team.belongsTo(User, { foreignKey: 'coachId', as: 'coach' });

Team.hasMany(Player, { foreignKey: 'teamId', as: 'players' });
Player.belongsTo(Team, { foreignKey: 'teamId', as: 'team' });

Team.hasMany(Game, { foreignKey: 'homeTeamId', as: 'homeGames' });
Team.hasMany(Game, { foreignKey: 'awayTeamId', as: 'awayGames' });
Game.belongsTo(Team, { foreignKey: 'homeTeamId', as: 'homeTeam' });
Game.belongsTo(Team, { foreignKey: 'awayTeamId', as: 'awayTeam' });

Game.hasMany(GameReport, { foreignKey: 'gameId', as: 'reports' });
GameReport.belongsTo(Game, { foreignKey: 'gameId', as: 'game' });
GameReport.belongsTo(User, { foreignKey: 'reporterId', as: 'reporter' });
GameReport.belongsTo(User, { foreignKey: 'reviewerId', as: 'reviewer' });

const setupDatabase = async () => {
  await sequelize.sync({ force: isTest });
  console.log('Database synced successfully');
};

module.exports = { sequelize, setupDatabase, User, Team, Player, Game, GameReport };
