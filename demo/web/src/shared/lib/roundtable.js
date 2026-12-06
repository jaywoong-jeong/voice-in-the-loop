export function roundtablePositions(people) {
  return people.map((person, index) => {
    const angle = -Math.PI / 2 + index / Math.max(1, people.length) * Math.PI * 2;
    return { ...person, x: 50 + Math.cos(angle) * 42, y: 50 + Math.sin(angle) * 42 };
  });
}
