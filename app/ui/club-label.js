export function clubLabel(texts, catalogueKey) {
  const [number, kind] = catalogueKey.split('-');
  if (kind === 'iron') return texts.iron(number);
  if (kind === 'wedge') return `${number}°`;
  return 'PW';
}
