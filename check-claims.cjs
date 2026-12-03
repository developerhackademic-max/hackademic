const { applicationDefault, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

initializeApp({
  credential: applicationDefault(),
  projectId: 'hackademic-website'
});

getAuth().getUserByEmail('director@hackademic.in')
  .then(user => {
    const id = user.customClaims?.legacyUserId;
    console.log(id == null ? 'No legacyUserId claim' : `legacyUserId=${id}`);
  })
  .catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });