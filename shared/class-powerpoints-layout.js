(function (root, make) {
  const layout = make();
  if (typeof module === 'object' && module.exports) module.exports = layout;
  else root.MLHPowerPointsLayout = layout;
})(globalThis, function () {
  'use strict';
  const midY = ([, y, , height]) => y + height / 2;
  const midX = ([x, , width]) => x + width / 2;

  function readingOrder(items) {
    const positioned = items.filter(item => item.box).sort((a, b) => midY(a.box) - midY(b.box));
    const rows = [];
    for (const item of positioned) {
      const y = midY(item.box);
      const row = rows.at(-1);
      if (row && y - row.y <= 1.6) row.items.push(item);
      else rows.push({ y, items: [item] });
    }
    return rows.flatMap(row => row.items.sort((a, b) => midX(a.box) - midX(b.box)));
  }

  function answerBoxes(fields, clips, title) {
    const listening = /\blistening exercise\b/i.test(title || '');
    const column = clips.length > 1 && clips.length === fields.length &&
      clips.every(clip => Math.abs(midX(clip.box) - midX(clips[0].box)) < 5) &&
      clips.slice(1).every((clip, index) => midY(clip.box) - midY(clips[index].box) >= 3.2);
    const boxes = fields.map((field, index) => {
      if (listening && column && field.box) {
        const [x, y, width, height] = clips[index].box;
        const left = x + width + 1.3;
        const next = clips[index + 1];
        const gap = next ? midY(next.box) - midY(clips[index].box) : 10;
        const boxHeight = Math.min(height, gap - 0.4, 5.5);
        const top = y + (height - boxHeight) / 2;
        if (left <= 85 && top + boxHeight <= 100) return [left, top, Math.min(26, 97 - left), boxHeight];
      }
      if (!field.box) return null;
      const [x, y, width, height] = field.box;
      if (x < 0 || y < 0 || x >= 92 || y >= 98 || height < 2) return null;
      const right = Math.min(98, x + width);
      const left = clips.reduce((current, { box: [ax, ay, aw, ah] }) =>
        ax < right && ax + aw > x - 1 && ay < y + height && ay + ah > y ? Math.max(current, ax + aw + 1) : current, x);
      return right - left >= 8 ? [left, y, right - left, Math.min(height, 100 - y)] : null;
    });
    // Adjacent table cells can differ by a fraction of a pixel after export.
    // Move a conflicting field below the slide so both answers stay usable.
    return boxes.map((box, index) => {
      if (!box) return null;
      const [x, y, width, height] = box;
      const overlaps = boxes.slice(0, index).some(previous => {
        if (!previous) return false;
        const [px, py, pw, ph] = previous;
        return Math.min(x + width, px + pw) - Math.max(x, px) > .25 &&
          Math.min(y + height, py + ph) - Math.max(y, py) > .25;
      });
      return overlaps ? null : box;
    });
  }

  function isListeningQuestion(slide) {
    return Boolean(slide.questions?.length || slide.wordSelection || slide.review ||
      /\b(?:listening|quiz|questions?|test)\b/i.test(slide.title || ''));
  }

  function demonstrationAudioBoxes(clips, occupied, canvasWidth, canvasHeight) {
    const height = 44 / canvasHeight * 100;
    const gapX = 6 / canvasWidth * 100;
    const gapY = 4 / canvasHeight * 100;
    const obstacles = [...occupied];
    return clips.map(({ box: [x, y, , originalHeight], buttonWidth = 112 }) => {
      const width = buttonWidth / canvasWidth * 100;
      const top = y + (originalHeight - height) / 2;
      const preferredX = Math.min(x, 100 - gapX - width);
      const xs = [preferredX, ...obstacles.flatMap(([ox, , w]) => [ox + w + gapX, ox - width - gapX])];
      const ys = [top, ...obstacles.flatMap(([, oy, , h]) => [oy + h + gapY, oy - height - gapY])];
      let best = null;
      let distance = Infinity;
      for (const left of xs) {
        if (left < gapX || left + width > 100 - gapX || Math.abs(left - preferredX) > 20) continue;
        for (const upper of ys) {
          if (upper < gapY || upper + height > 100 - gapY || Math.abs(upper - top) > 12) continue;
          const displacement = Math.abs(left - preferredX) + 2 * Math.abs(upper - top);
          if (displacement >= distance) continue;
          if (obstacles.some(([ox, oy, w, h]) =>
            left + width > ox - gapX + .01 && left < ox + w + gapX - .01 &&
            upper + height > oy - gapY + .01 && upper < oy + h + gapY - .01)) continue;
          best = [left, upper, width, height];
          distance = displacement;
        }
      }
      if (best) obstacles.push(best);
      return best;
    });
  }

  function normalise(value) {
    return value.toLocaleLowerCase('en-GB').normalize('NFKD').replace(/\p{M}/gu, '')
      .replace(/[’']/g, '').replace(/\ba\s+cappella\b/g, 'acappella')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  function markAnswer(guess, answer, { acceptedConcepts, minAcceptedConcepts = 1 } = {}) {
    const entered = normalise(guess);
    if (!entered) return false;
    if (acceptedConcepts) {
      const phrase = ' ' + entered + ' ';
      const matches = acceptedConcepts.filter(concept =>
        concept.answers.some(choice => phrase.includes(' ' + normalise(choice) + ' ')));
      return matches.length >= minAcceptedConcepts;
    }
    if (answer.includes(',')) {
      const parts = value => value.split(/[,;]|\band\b/i).map(normalise).filter(Boolean).sort();
      const keys = parts(answer);
      const inputs = parts(guess);
      if (keys.length === inputs.length && keys.every((key, index) => key === inputs[index])) return true;
    }
    return [answer, ...answer.split(/\s*\/\s*|\s+or\s+/i)].some(choice => normalise(choice) === entered);
  }

  function currentGrade(saved, index, answer, field) {
    if (!answer) return null;
    const grade = saved.graded?.[index];
    if (!grade || grade.submitted !== saved.answers?.[index]) return null;
    return { correct: markAnswer(grade.submitted, answer, field) };
  }

  function selectedOptions(field, value = '') {
    if (!field.options) return [];
    if (field.allThatApply) {
      const choices = value.split(/[,;]|\band\b/i).map(normalise);
      return field.options.filter(option => choices.includes(normalise(option)));
    }
    const choices = field.maxChoices > 1 ? value.split(',').map(option => option.trim()) : [value];
    return field.options.filter(option => choices.includes(option));
  }

  function wordSelectionGrade(selection, key) {
    const { selected, submitted } = selection || {};
    if (!selected?.length || selected.join(',') !== submitted?.join(',')) return null;
    return { correct: key.filter(word => selected.includes(word)).length, answered: key.length };
  }

  function slideScore(slide, saved = {}) {
    const words = slide.wordSelection?.correct;
    const wordGrade = words && wordSelectionGrade(saved.wordSelection, words);
    let correct = wordGrade?.correct ?? 0;
    let answered = wordGrade?.answered ?? 0;
    let total = words?.length ?? 0;
    for (const [index, field] of (slide.questions || []).entries()) {
      if (!field.answer || field.scored === false) continue;
      const key = field.maxChoices > 1 ? selectedOptions(field, field.answer) : null;
      const available = key ? key.length : 1;
      total += available;
      const grade = currentGrade(saved, index, field.answer, field);
      if (!grade) continue;
      answered += available;
      correct += key
        ? selectedOptions(field, saved.answers[index]).filter(option => key.includes(option)).length
        : Number(grade.correct);
    }
    return { correct, answered, total };
  }

  function deckScore(slides, savedSlides = {}) {
    let correct = 0;
    let answered = 0;
    for (const slide of slides) {
      const saved = savedSlides[slide.id];
      if (!saved) continue;
      const score = slideScore(slide, saved);
      correct += score.correct;
      answered += score.answered;
    }
    return { correct, answered, accuracy: answered ? Math.round(correct / answered * 100) : 0 };
  }
  function sectionTitle(title) {
    return (title || '').trim().replace(/^Lesson\s+\d+(?:\s*[-–—:]\s*|$)/i, '');
  }

  function sectionStops(slides, sections) {
    const indexes = new Map(slides.map((slide, index) => [slide.id, index]));
    const counts = new Map();
    for (const section of sections) {
      const title = sectionTitle(section.title);
      counts.set(title, (counts.get(title) || 0) + 1);
    }
    const seen = new Set([slides[0]?.id]);
    const stops = [];
    for (const section of sections) {
      const index = indexes.get(section.slide);
      if (index == null || seen.has(section.slide)) continue;
      seen.add(section.slide);
      const label = sectionTitle(section.title);
      const title = !label || counts.get(label) > 1 ? sectionTitle(slides[index].title) || label : label;
      stops.push({ index, title: title || 'Slide ' + (index + 1) });
    }
    const duplicates = new Set(stops.filter((stop, i) => stops.findIndex(other => other.title === stop.title) !== i)
      .map(stop => stop.title));
    return stops.sort((a, b) => a.index - b.index).map(({ index, title }) => ({
      index, title: duplicates.has(title) ? title + ' · Slide ' + (index + 1) : title,
    }));
  }
  function sectionNavigation(slides, sections, slideIndex) {
    const initial = sections.find(section => section.slide === slides[0]?.id);
    const title = initial ? sectionTitle(initial.title) || sectionTitle(slides[0]?.title) : '';
    const stops = [{ index: 0, title: title || 'Start' }, ...sectionStops(slides, sections)];
    const current = stops.findLast(stop => stop.index <= slideIndex) || stops[0];
    return { stops, current };
  }

  function migrateSplitDeckProgress(progress, catalogue) {
    const replacements = catalogue.filter(item => item.replaces &&
      (item.replaces === progress.deck || progress.decks[item.replaces]));
    if (!replacements.length) return progress;
    const decks = { ...progress.decks };
    for (const item of replacements) {
      const previous = progress.decks[item.replaces] || {};
      const current = decks[item.id] || {};
      const slideIds = new Set(item.progressSlides);
      const saved = Object.fromEntries(Object.entries(previous.saved || {}).filter(([id]) => slideIds.has(id)));
      decks[item.id] = { slide: slideIds.has(previous.slide) ? previous.slide : undefined,
        ...current, saved: { ...saved, ...current.saved } };
      delete decks[item.replaces];
    }
    const active = replacements.filter(item => item.replaces === progress.deck);
    const target = active.find(item => item.progressSlides.includes(progress.decks[item.replaces]?.slide)) || active[0];
    return { ...progress, deck: target?.id || progress.deck, decks };
  }

  return { readingOrder, answerBoxes, isListeningQuestion, demonstrationAudioBoxes, markAnswer, currentGrade, selectedOptions, wordSelectionGrade, slideScore, deckScore, sectionStops, sectionNavigation, migrateSplitDeckProgress };
});
