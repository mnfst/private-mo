import { Linking, StyleProp, Text, TextStyle } from 'react-native';
import { colors, typography } from '../../theme/tokens';

type Segment = { text: string; bold?: boolean; href?: string };

const TOKEN = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;

/** Parses the subset of markdown the bot uses: **bold** and [label](url). */
export function parseInlineMarkdown(source: string): Segment[] {
  return source
    .split(TOKEN)
    .filter(Boolean)
    .map((part) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return { text: part.slice(2, -2), bold: true };
      }
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
      if (link) return { text: link[1], href: link[2] };
      return { text: part };
    });
}

type Props = {
  children: string;
  style?: StyleProp<TextStyle>;
  linkStyle?: StyleProp<TextStyle>;
};

export function RichText({ children, style, linkStyle }: Props) {
  return (
    <Text style={style}>
      {parseInlineMarkdown(children).map((seg, i) => {
        if (seg.href) {
          return (
            <Text
              key={i}
              accessibilityRole="link"
              style={[{ color: colors.primary }, linkStyle]}
              onPress={() => Linking.openURL(seg.href!)}
            >
              {seg.text}
            </Text>
          );
        }
        if (seg.bold) {
          return (
            <Text key={i} style={{ fontFamily: typography.messageBold.fontFamily }}>
              {seg.text}
            </Text>
          );
        }
        return seg.text;
      })}
    </Text>
  );
}
