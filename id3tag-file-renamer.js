import process from 'node:process';
import fs from 'node:fs';
import path from 'node:path';
import NodeID3 from 'node-id3';

function improveTitle(title) {
    const newTitle = title.replace(/(\sExplicit(\s|$))|(\s\(Explicit\)(\s|$))/, '');
    return {
        hasTitleChanged: title !== newTitle,
        title: newTitle,
    };
}

async function handleTags(srcPath) {
    const tags = await NodeID3.Promise.read(srcPath);

    const { hasTitleChanged, title } = improveTitle(tags.title);
    if (hasTitleChanged) {
        console.log('title changed:',{
            srcPath,
            oldTitle: tags.title,
            newTitle: title,
        });
        await NodeID3.Promise.update({ title, }, srcPath);
    }
}

function sanatizeFileName(filename) {
    const invalidCharactors = new Set(['<', '>', ':', '"', '/', '\\', '|', '?', '*']);
    const hasInvalidCharactors = filename.split('').some(c => invalidCharactors.has(c));
    if (hasInvalidCharactors) {
        return {
            hasInvalidCharactors,
            filename: filename.split('').filter(c => !invalidCharactors.has(c)).join(''),
        };
    }

    return {
        hasInvalidCharactors,
        filename,
    };
}

async function handleFileName(srcPath) {
    const tags = await NodeID3.Promise.read(srcPath);

    const dirname = path.dirname(srcPath);
    const extname = path.extname(srcPath);
    const { hasInvalidCharactors, filename } = sanatizeFileName(`${tags.performerInfo} - ${tags.title}${extname}`);
    if (hasInvalidCharactors) {
        console.log('invalid song:', {
            artist: tags.artist,
            performerInfo: tags.performerInfo,
            title: tags.title,
            filename,
        });
    }

    const targetPath = path.join(dirname, filename);
    if (targetPath !== srcPath) {
        await fs.promises.rename(srcPath, targetPath);
    }
}

async function main() {
    const [, , ...filePaths] = process.argv;
    if (filePaths.length === 0) {
        throw new Error('No pattern given');
    }

    for (const filePath of filePaths) {
        await handleTags(filePath);
        await handleFileName(filePath);
    }
}

main();

