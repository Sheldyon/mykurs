const path = require('path');
const { Umzug, SequelizeStorage } = require('umzug');
const { sequelize } = require('./sequelize');

function createUmzug() {
  return new Umzug({
    migrations: {
      glob: path.join(__dirname, '../../migrations/*.js')
    },
    context: sequelize.getQueryInterface(),
    storage: new SequelizeStorage({ sequelize }),
    logger: console
  });
}

async function migrateUp() {
  const umzug = createUmzug();
  await umzug.up();
}

module.exports = { migrateUp };

if (require.main === module) {
  migrateUp()
    .then(async () => {
      await sequelize.close();
      process.exit(0);
    })
    .catch(async (e) => {
      console.error(e);
      await sequelize.close();
      process.exit(1);
    });
}

