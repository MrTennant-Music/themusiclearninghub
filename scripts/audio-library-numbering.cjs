const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const library = path.join(os.homedir(), 'Library/CloudStorage/OneDrive-GlowScotland/Other/Audio Concept Library');
const numberedTitle = /^Unnamed (\d+)$/;

function getRenumbering(concept) {
  const entries = concept.files.flatMap(file => {
    const match = numberedTitle.exec(concept.fileMeta[file]?.title);
    return match ? [{ file, number: Number(match[1]) }] : [];
  }).sort((a, b) => a.number - b.number);
  return entries.flatMap(({ file, number }, index) => {
    const nextNumber = index + 1;
    if (number === nextNumber && concept.fileMeta[file].title === 'Unnamed ' + nextNumber) return [];
    return [{ file, title: 'Unnamed ' + nextNumber }];
  });
}

function renumberTitles(concept) {
  const changes = getRenumbering(concept);
  for (const { file, title } of changes) concept.fileMeta[file].title = title;
  return changes.length;
}

async function missing(file) {
  try {
    await fs.lstat(file);
    return false;
  } catch (error) {
    if (error.code === 'ENOENT') return true;
    throw error;
  }
}

async function saveNumbering(projectRoot, catalogue, concepts, removed) {
  const cataloguePath = path.join(projectRoot, 'audio-concept-library-data.json');
  const undo = [];
  const previews = path.join(projectRoot, '.audio-library-preview');
  async function moveToArchive(group, oldName, destination) {
    const source = path.join(library, group, oldName);
    const oldLink = path.join(previews, group, oldName);
    if (!(await fs.lstat(oldLink)).isSymbolicLink() || await fs.realpath(oldLink) !== await fs.realpath(source)) {
      throw Error('The audio preview does not match the OneDrive file for ' + oldName);
    }
    if (!await missing(destination)) {
      throw Error('The archive filename is already in use: ' + path.basename(destination));
    }
    await fs.rename(source, destination);
    undo.push(() => fs.rename(destination, source));
    await fs.unlink(oldLink);
    undo.push(() => fs.symlink(source, oldLink));
  }
  const temporaryCatalogue = cataloguePath + '.numbering.tmp';
  try {
    if (removed) {
      const archive = library + ' Removed Excerpts';
      await fs.mkdir(archive, { recursive: true });
      const folder = await fs.mkdtemp(path.join(archive, 'excerpt-'));
      undo.push(() => fs.rmdir(folder));
      await moveToArchive(removed.concept.path, removed.file, path.join(folder, removed.file));
    }
    for (const concept of concepts) renumberTitles(concept);
    await fs.writeFile(temporaryCatalogue, JSON.stringify(catalogue, null, 2) + '\n');
    await fs.rename(temporaryCatalogue, cataloguePath);
  } catch (error) {
    const rollbackErrors = [];
    for (const action of undo.reverse()) {
      try { await action(); } catch (failure) { rollbackErrors.push(failure.message); }
    }
    await fs.rm(temporaryCatalogue, { force: true });
    if (rollbackErrors.length) throw Error(error.message + ' Rollback also reported: ' + rollbackErrors.join(', '));
    throw error;
  }
}

module.exports = { renumberTitles, numberedTitle, saveNumbering };
