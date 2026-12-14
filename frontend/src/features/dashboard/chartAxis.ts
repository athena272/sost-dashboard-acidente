export const CATEGORY_AXIS_MIN_WIDTH = 72;
export const CATEGORY_AXIS_MAX_WIDTH = 196;
export const CATEGORY_AXIS_FONT_SIZE = 12;
export const CATEGORY_AXIS_MAX_LINES = 2;
export const CATEGORY_ROW_HEIGHT = 28;
export const CATEGORY_ROW_HEIGHT_WRAPPED = 44;
export const CATEGORY_CHART_MIN_HEIGHT = 260;
export const CATEGORY_CHART_PADDING = 36;
export const VERTICAL_BAR_TICK_ANGLE = -90;
export const VERTICAL_BAR_AXIS_MIN_HEIGHT = 56;
export const VERTICAL_BAR_PLOT_HEIGHT = 220;

const CATEGORY_AXIS_CHAR_WIDTH = CATEGORY_AXIS_FONT_SIZE * 0.62;
const CATEGORY_AXIS_LABEL_GAP = 12;

export function charsForAxisWidth(
  width: number,
  fontSize = CATEGORY_AXIS_FONT_SIZE,
): number {
  const usableWidth = Math.max(0, width - CATEGORY_AXIS_LABEL_GAP);
  const charWidth = Math.max(1, fontSize * 0.62);
  return Math.max(1, Math.floor(usableWidth / charWidth));
}

function splitLabelWords(label: string): string[] {
  return label
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);
}

export function wrapAxisLabelLines(
  label: string,
  maxChars: number,
  maxLines = CATEGORY_AXIS_MAX_LINES,
): string[] {
  const words = splitLabelWords(label);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars || current.length === 0) {
      current = next;
      continue;
    }
    lines.push(current);
    current = word;
  }

  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;

  const visible = lines.slice(0, maxLines - 1);
  visible.push(lines.slice(maxLines - 1).join(' '));
  return visible;
}

export function maxWrappedLineCount(
  labels: readonly string[],
  maxChars: number,
): number {
  return labels.reduce((current, label) => {
    return Math.max(current, wrapAxisLabelLines(label, maxChars).length);
  }, 1);
}

function longestWordLength(labels: readonly string[]): number {
  return labels.reduce((current, label) => {
    const longestWord = splitLabelWords(label).reduce(
      (wordMax, word) => Math.max(wordMax, word.length),
      0,
    );
    return Math.max(current, longestWord);
  }, 0);
}

function labelsFitInWidth(labels: readonly string[], width: number): boolean {
  const maxChars = charsForAxisWidth(width);
  return labels.every((label) => {
    const lines = wrapAxisLabelLines(label, maxChars);
    return (
      lines.length <= CATEGORY_AXIS_MAX_LINES &&
      lines.every((line) => line.length <= maxChars)
    );
  });
}

export function categoryAxisWidth(
  labels: readonly string[],
  options?: { min?: number; max?: number },
): number {
  const min = options?.min ?? CATEGORY_AXIS_MIN_WIDTH;
  const max = options?.max ?? CATEGORY_AXIS_MAX_WIDTH;
  const longestLabel = labels.reduce(
    (current, label) => Math.max(current, label.trim().length),
    0,
  );
  const neededChars = Math.max(
    longestWordLength(labels),
    Math.ceil(longestLabel / CATEGORY_AXIS_MAX_LINES),
  );
  let width = Math.min(
    max,
    Math.max(
      min,
      Math.ceil(neededChars * CATEGORY_AXIS_CHAR_WIDTH) + CATEGORY_AXIS_LABEL_GAP,
    ),
  );

  while (width < max && !labelsFitInWidth(labels, width)) {
    width += 4;
  }

  return Math.min(max, width);
}

export function chartHeightForCategories(
  count: number,
  lineCount = 1,
): number {
  if (count <= 0) return CATEGORY_CHART_MIN_HEIGHT;
  const rowHeight =
    lineCount > 1 ? CATEGORY_ROW_HEIGHT_WRAPPED : CATEGORY_ROW_HEIGHT;
  return Math.max(
    CATEGORY_CHART_MIN_HEIGHT,
    count * rowHeight + CATEGORY_CHART_PADDING,
  );
}

export function verticalCategoryAxisHeight(labels: readonly string[]): number {
  const longestLabel = labels.reduce(
    (current, label) => Math.max(current, label.trim().length),
    0,
  );
  return Math.max(
    VERTICAL_BAR_AXIS_MIN_HEIGHT,
    Math.ceil(longestLabel * CATEGORY_AXIS_CHAR_WIDTH) + 18,
  );
}

export function chartHeightForVerticalBars(labels: readonly string[]): number {
  return Math.max(
    CATEGORY_CHART_MIN_HEIGHT,
    VERTICAL_BAR_PLOT_HEIGHT + verticalCategoryAxisHeight(labels),
  );
}
