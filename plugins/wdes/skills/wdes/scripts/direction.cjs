'use strict';

function normalize(value) {
  return value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
    .replaceAll('ı', 'i').replace(/[^\p{L}\d]+/gu, ' ').trim();
}

// Only packaged terms become expressions. Keep word boundaries even for
// inflections, so "platform" never matches "form".
function relevance(text, term) {
  const weight = term.includes(' ') ? 5 : 1;
  if (text.includes(' ' + term + ' ')) return 2 * weight;
  if (term.length < 4) return 0;
  const stem = term.replace(/p$/, '[pb]').replace(/k$/, '[kg]').replace(/t$/, '[td]');
  const suffix = '(?:s|es|(?:lar|ler)?(?:im|um|i|u|si|su)?(?:n?[iaue]|y[iaue]|n?[dt][ae]n?|nin|nun|in|un|nda|nde|ndaki|ndeki)?)';
  return new RegExp(' ' + stem + suffix + ' ').test(text) ? weight : 0;
}

function referenceSearch(patterns, brief, patternId) {
  const text = ' ' + normalize(brief) + ' ';
  const matches = [];
  for (const { id, intent, terms, composition, narrow, review, rules, sources } of patterns) {
    const pattern = { id, intent, composition, narrow, review, rules, sources };
    if (patternId !== undefined) {
      if (id === patternId) return [pattern];
      continue;
    }
    let score = 0;
    for (const term of new Set(terms.map(normalize))) score += relevance(text, term);
    if (score) matches.push({ pattern, score });
  }
  return matches.sort((a, b) => b.score - a.score).slice(0, 2).map(m => m.pattern);
}

module.exports = { referenceSearch };
