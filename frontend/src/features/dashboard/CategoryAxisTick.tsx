import { CHART_COLORS } from './chartTheme';
import {
  CATEGORY_AXIS_FONT_SIZE,
  charsForAxisWidth,
  wrapAxisLabelLines,
} from './chartAxis';

export type CategoryAxisTickProps = {
  x?: number;
  y?: number;
  payload?: { value?: string | number };
  width?: number;
  textAnchor?: 'start' | 'middle' | 'end' | 'inherit';
  fill?: string;
  fontSize?: number;
  angle?: number;
};

export function CategoryAxisTick({
  x = 0,
  y = 0,
  payload,
  width = 120,
  textAnchor = 'end',
  fill = CHART_COLORS.muted,
  fontSize = CATEGORY_AXIS_FONT_SIZE,
  angle = 0,
}: CategoryAxisTickProps) {
  const fullLabel = String(payload?.value ?? '');
  const lines =
    angle === 0
      ? wrapAxisLabelLines(fullLabel, charsForAxisWidth(width, fontSize))
      : fullLabel
        ? [fullLabel]
        : [];
  const lineHeight = fontSize + 2;
  const firstLineOffset =
    lines.length > 1 ? -((lines.length - 1) * lineHeight) / 2 : 0;
  const anchor = textAnchor === 'inherit' ? 'end' : textAnchor;

  return (
    <g transform={`translate(${x},${y})`}>
      {fullLabel ? <title>{fullLabel}</title> : null}
      <text
        textAnchor={anchor}
        fill={fill}
        fontSize={fontSize}
        dominantBaseline="middle"
        transform={angle === 0 ? undefined : `rotate(${angle})`}
      >
        {lines.map((line, index) => (
          <tspan
            key={`${line}-${index}`}
            x={0}
            dy={index === 0 ? firstLineOffset : lineHeight}
          >
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}
