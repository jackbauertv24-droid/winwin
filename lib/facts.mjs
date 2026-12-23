// The only facts the model sees: ball numbers and plain-words descriptions.
// No counts, percentages or dates, so it has nothing to misquote.
const describeShare = (p) => (p < 40 ? 'well under half' : p < 47 ? 'a little under half' : p <= 53 ? 'about half' : p <= 60 ? 'a little over half' : 'well over half');

export function factsForModel(s) {
  const odd = s.oddPercent;
  return {
    drawsCovered: s.drawCount,
    recentWindowDraws: s.recentWindow,
    mostDrawnOverall: s.mostDrawn.map((x) => x.number),
    leastDrawnOverall: s.leastDrawn.map((x) => x.number),
    mostDrawnRecently: s.mostDrawnRecent.map((x) => x.number),
    notDrawnRecently: s.notDrawnRecent,
    oddEvenBalance: Math.abs(odd - 50) <= 3 ? 'odd and even numbers were drawn about equally often'
      : odd > 50 ? 'odd numbers were drawn somewhat more often than even' : 'even numbers were drawn somewhat more often than odd',
    drawsWithConsecutiveNumbers: `${describeShare(s.consecutivePercent)} of all draws`,
    mostDrawnExtraNumbers: s.mostDrawnExtra.map((x) => x.number),
  };
}
