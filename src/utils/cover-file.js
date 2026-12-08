'use strict';

const fs = require('fs').promises;
const path = require('path');

const COVER_DIRECTORY = path.resolve(__dirname, '..', '..', 'uploads', 'covers');

function resolveCoverPath(coverUrl) {
  const prefix = '/uploads/covers/';
  if (typeof coverUrl !== 'string' || !coverUrl.startsWith(prefix)) return null;

  const filePath = path.resolve(COVER_DIRECTORY, path.basename(coverUrl));
  if (!filePath.startsWith(`${COVER_DIRECTORY}${path.sep}`)) return null;
  return filePath;
}

async function removeCoverFile(coverUrl) {
  const filePath = resolveCoverPath(coverUrl);
  if (!filePath) return;

  try {
    await fs.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

module.exports = { removeCoverFile };
