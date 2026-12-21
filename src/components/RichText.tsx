import { Fragment, type ReactNode } from 'react';
import { Linking, Text, type StyleProp, type TextStyle } from 'react-native';
import { useColors } from '@/theme';

/**
 * Minimal markdown for tutor answers: **bold**, *italic*, [links](https://…), bare https:// URLs,
 * "- " / "* " bullets and "#" headings.
 */

// Order matters: bold before italic, markdown links before bare URLs.
// Italic only around words ("*The good news?*"), never in math like "2*3*4".
const INLINE =
  /(\*\*[^*\n]+\*\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s)\]]+|(?<![\p{L}\p{N}*])\*(?=\p{L})[^*\n]+?\*(?![\p{L}\p{N}*]))/gu;


function open(url: string) {
  void Linking.openURL(url).catch(() => {});
}

function inline(line: string, keyPrefix: string, linkStyle: TextStyle, base?: TextStyle): ReactNode[] {
  return line
    .split(INLINE)
    .filter(Boolean)
    .map((part, i) => {
      const key = `${keyPrefix}-${i}`;
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <Text key={key} style={[base, { fontWeight: '700' }]}>
            {part.slice(2, -2)}
          </Text>
        );
      }
      const md = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part);
      if (md) {
        return (
          <Text key={key} style={[base, linkStyle]} onPress={() => open(md[2]!)} accessibilityRole="link">
            {md[1]}
          </Text>
        );
      }
      if (/^https?:\/\//.test(part)) {
        // Keep sentence punctuation that the URL regex swallowed outside the link.
        const trail = /[.,;:!?]+$/.exec(part)?.[0] ?? '';
        const url = trail ? part.slice(0, -trail.length) : part;
        return (
          <Fragment key={key}>
            <Text style={[base, linkStyle]} onPress={() => open(url)} accessibilityRole="link">
              {url.replace(/^https?:\/\/(www\.)?/, '')}
            </Text>
            {trail ? <Text style={base}>{trail}</Text> : null}
          </Fragment>
        );
      }
      if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) {
        return (
          <Text key={key} style={[base, { fontStyle: 'italic' }]}>
            {part.slice(1, -1)}
          </Text>
        );
      }
      return (
        <Text key={key} style={base}>
          {part}
        </Text>
      );
    });
}

export function RichText({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  const linkStyle: TextStyle = { color: useColors().accent, textDecorationLine: 'underline' };
  const lines = text.split('\n');
  return (
    <Text style={style}>
      {lines.map((raw, li) => {
        let line = raw;
        let heading = false;
        if (/^#{1,6}\s/.test(line)) {
          line = line.replace(/^#{1,6}\s/, '');
          heading = true;
        }
        line = line.replace(/^(\s*)[-*]\s+/, '$1• ');
        return (
          <Fragment key={li}>
            {inline(line, String(li), linkStyle, heading ? { fontWeight: '700' } : undefined)}
            {li < lines.length - 1 ? '\n' : null}
          </Fragment>
        );
      })}
    </Text>
  );
}
