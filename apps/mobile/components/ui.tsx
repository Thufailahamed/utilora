import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { RegisteredTool } from "@utilora/tool-registry";
import { getCategory } from "@utilora/tool-registry";
import type { AppColors } from "../theme";

export const toolGlyphs: Record<string, string> = {
  percentage_calculator: "%",
  unit_converter: "↔",
  word_counter: "Aa",
  json_formatter: "{}",
  qr_generator: "QR",
  image_inspector: "IMG",
  sha256_checksum: "#",
  uuid_generator: "ID",
  base64_converter: "64",
  url_converter: "URL",
  csv_inspector: "CSV",
  text_diff: "Δ",
};

export const categoryGlyphs: Record<string, string> = {
  pdf: "PDF",
  image: "IMG",
  video: "VID",
  audio: "AUD",
  text: "Aa",
  files: "FL",
  calculators: "=",
  converters: "↔",
  developer: "</>",
  generators: "GEN",
  studio: "ST",
  finance: "$",
  learn: "ED",
  games: "G",
  quizzes: "?",
  templates: "T",
  explore: "EX",
  career: "CV",
  daily: "D",
  wellness: "+",
};

export function tierInk(tone: string) {
  return tone.toLowerCase() === "#bafa45" ? "#1c2408" : "#ffffff";
}

export function BrandMark({
  size = 22,
  color,
}: {
  size?: number;
  color: string;
}) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {[0, 60, 120].map((degree) => (
        <View
          key={degree}
          style={{
            position: "absolute",
            width: Math.max(2, size * 0.16),
            height: size * 0.92,
            borderRadius: 99,
            backgroundColor: color,
            transform: [{ rotate: `${degree}deg` }],
          }}
        />
      ))}
    </View>
  );
}

export function TabIcon({
  name,
  color,
}: {
  name: "home" | "explore" | "search" | "workspace" | "profile";
  color: string;
}) {
  return (
    <View
      style={{
        width: 24,
        height: 24,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {name === "home" && (
        <>
          <View
            style={{
              position: "absolute",
              width: 11,
              height: 11,
              top: 2.5,
              borderLeftWidth: 2,
              borderTopWidth: 2,
              borderColor: color,
              borderRadius: 1.5,
              transform: [{ rotate: "45deg" }],
            }}
          />
          <View
            style={{
              position: "absolute",
              width: 14,
              height: 11,
              bottom: 3,
              borderWidth: 2,
              borderTopWidth: 0,
              borderColor: color,
              borderBottomLeftRadius: 3,
              borderBottomRightRadius: 3,
            }}
          />
        </>
      )}
      {name === "explore" && (
        <>
          <View
            style={{
              width: 19,
              height: 19,
              borderRadius: 10,
              borderWidth: 2,
              borderColor: color,
            }}
          />
          <View
            style={{
              position: "absolute",
              width: 3,
              height: 11,
              borderRadius: 2,
              backgroundColor: color,
              transform: [{ rotate: "42deg" }],
            }}
          />
        </>
      )}
      {name === "search" && (
        <>
          <View
            style={{
              position: "absolute",
              top: 2,
              left: 2,
              width: 14,
              height: 14,
              borderRadius: 7,
              borderWidth: 2,
              borderColor: color,
            }}
          />
          <View
            style={{
              position: "absolute",
              right: 2.5,
              bottom: 2.5,
              width: 2.4,
              height: 8,
              borderRadius: 2,
              backgroundColor: color,
              transform: [{ rotate: "-45deg" }],
            }}
          />
        </>
      )}
      {name === "workspace" && (
        <View style={{ gap: 4, alignItems: "flex-start" }}>
          <View
            style={{
              width: 18,
              height: 3,
              borderRadius: 2,
              backgroundColor: color,
            }}
          />
          <View
            style={{
              width: 13,
              height: 3,
              borderRadius: 2,
              backgroundColor: color,
            }}
          />
          <View
            style={{
              width: 18,
              height: 3,
              borderRadius: 2,
              backgroundColor: color,
            }}
          />
        </View>
      )}
      {name === "profile" && (
        <>
          <View
            style={{
              position: "absolute",
              top: 3,
              width: 7,
              height: 7,
              borderRadius: 4,
              borderWidth: 2,
              borderColor: color,
            }}
          />
          <View
            style={{
              position: "absolute",
              bottom: 3,
              width: 16,
              height: 9,
              borderWidth: 2,
              borderColor: color,
              borderBottomWidth: 0,
              borderTopLeftRadius: 9,
              borderTopRightRadius: 9,
            }}
          />
        </>
      )}
    </View>
  );
}

export function TabScreen({
  children,
  colors,
}: {
  children: ReactNode;
  colors: AppColors;
}) {
  return (
    <SafeAreaView
      edges={["top"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      {children}
    </SafeAreaView>
  );
}

export function BrandHeader({
  colors,
  right,
  subtitle,
}: {
  colors: AppColors;
  right?: ReactNode;
  subtitle?: string;
}) {
  return (
    <View style={styles.brandHeader}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <BrandMark size={24} color={colors.text} />
        <View>
          <Text
            accessibilityRole="header"
            style={{
              color: colors.text,
              fontSize: 27,
              fontWeight: "800",
              letterSpacing: -2,
              lineHeight: 28,
            }}
          >
            utilora
          </Text>
          {subtitle ? (
            <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 1 }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {right}
    </View>
  );
}

export function PageTitle({
  eyebrow,
  title,
  subtitle,
  colors,
  right,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  colors: AppColors;
  right?: ReactNode;
}) {
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1, minWidth: 0 }}>
          {eyebrow ? (
            <Text style={[styles.eyebrow, { color: colors.muted }]}>
              {eyebrow}
            </Text>
          ) : null}
          <Text
            accessibilityRole="header"
            style={{
              color: colors.text,
              fontSize: 30,
              fontWeight: "700",
              letterSpacing: -1.15,
              lineHeight: 34,
              marginTop: 2,
            }}
          >
            {title}
          </Text>
        </View>
        {right}
      </View>
      {subtitle ? (
        <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export function Card({
  children,
  colors,
  style,
}: {
  children: ReactNode;
  colors: AppColors;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 20,
          padding: 16,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Badge({
  label,
  colors,
  tone = "neutral",
}: {
  label: string;
  colors: AppColors;
  tone?: "neutral" | "accent" | "outline" | "success";
}) {
  const background =
    tone === "accent"
      ? colors.accent
      : tone === "success"
        ? colors.soft
        : tone === "outline"
          ? "transparent"
          : colors.soft;
  const color =
    tone === "accent"
      ? colors.accentInk
      : tone === "success"
        ? colors.success
        : colors.muted;
  return (
    <View
      style={{
        alignSelf: "flex-start",
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
        backgroundColor: background,
        borderWidth: tone === "outline" ? 1 : 0,
        borderColor: colors.border,
      }}
    >
      <Text style={{ color, fontSize: 11.5, fontWeight: "600" }}>{label}</Text>
    </View>
  );
}

export function ActionButton({
  label,
  onPress,
  colors,
  variant = "primary",
  disabled = false,
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  colors: AppColors;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const background =
    variant === "primary"
      ? colors.control
      : variant === "danger"
        ? colors.error
        : variant === "secondary"
          ? colors.surface
          : "transparent";
  const color =
    variant === "primary"
      ? colors.controlText
      : variant === "danger"
        ? "#ffffff"
        : variant === "secondary"
          ? colors.text
          : colors.muted;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: 46,
          paddingHorizontal: 16,
          paddingVertical: 11,
          borderRadius: 13,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: 7,
          backgroundColor: background,
          borderWidth: variant === "secondary" ? 1 : 0,
          borderColor: colors.border,
          opacity: disabled ? 0.45 : pressed ? 0.82 : 1,
        },
        style,
      ]}
    >
      <Text style={{ color, fontSize: 14, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  selected = false,
  onPress,
  colors,
  count,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  colors: AppColors;
  count?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 38,
        paddingHorizontal: 13,
        paddingVertical: 8,
        borderRadius: 999,
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: selected ? colors.control : colors.surface,
        borderWidth: 1,
        borderColor: selected ? colors.control : colors.border,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Text
        style={{
          color: selected ? colors.controlText : colors.text,
          fontSize: 13,
          fontWeight: "600",
        }}
      >
        {label}
      </Text>
      {typeof count === "number" ? (
        <Text
          style={{
            color: selected ? colors.controlText : colors.muted,
            fontSize: 11.5,
            opacity: selected ? 0.7 : 1,
          }}
        >
          {count}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function SectionHeader({
  title,
  colors,
  actionLabel,
  onAction,
  note,
}: {
  title: string;
  colors: AppColors;
  actionLabel?: string;
  onAction?: () => void;
  note?: string;
}) {
  return (
    <View style={{ gap: 3 }}>
      <View style={styles.rowBetween}>
        <Text
          accessibilityRole="header"
          style={{
            color: colors.text,
            fontSize: 19,
            fontWeight: "700",
            letterSpacing: -0.45,
            flex: 1,
          }}
        >
          {title}
        </Text>
        {actionLabel && onAction ? (
          <Pressable
            accessibilityRole="button"
            onPress={onAction}
            hitSlop={10}
            style={{ minHeight: 36, justifyContent: "center", paddingLeft: 12 }}
          >
            <Text
              style={{ color: colors.muted, fontSize: 13, fontWeight: "600" }}
            >
              {actionLabel} →
            </Text>
          </Pressable>
        ) : null}
      </View>
      {note ? (
        <Text style={{ color: colors.muted, fontSize: 12.5, lineHeight: 17 }}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

export function EmptyState({
  title,
  description,
  colors,
  actionLabel,
  onAction,
  compact = false,
}: {
  title: string;
  description: string;
  colors: AppColors;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}) {
  return (
    <View
      style={{
        alignItems: "center",
        paddingVertical: compact ? 20 : 30,
        paddingHorizontal: 18,
        borderRadius: 18,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: colors.border,
        backgroundColor: colors.surface,
        gap: 7,
      }}
    >
      <Text
        style={{
          color: colors.text,
          fontWeight: "700",
          fontSize: 16,
          textAlign: "center",
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          color: colors.muted,
          fontSize: 13,
          lineHeight: 19,
          textAlign: "center",
        }}
      >
        {description}
      </Text>
      {actionLabel && onAction ? (
        <ActionButton
          label={actionLabel}
          onPress={onAction}
          colors={colors}
          variant="secondary"
          style={{ marginTop: 6 }}
        />
      ) : null}
    </View>
  );
}

export function FavoriteStar({
  selected,
  onPress,
  toolName,
}: {
  selected: boolean;
  onPress: () => void;
  toolName: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${selected ? "Remove" : "Add"} ${toolName} favorite`}
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={8}
      style={{
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 12,
      }}
    >
      <Text style={{ fontSize: 21, color: selected ? "#c78a00" : "#8f8f8a" }}>
        {selected ? "★" : "☆"}
      </Text>
    </Pressable>
  );
}

export function ToolRow({
  tool,
  colors,
  tones,
  onPress,
  favorite,
  onToggleFavorite,
  onRemove,
  removeLabel,
  highlightedQuery,
  meta,
}: {
  tool: RegisteredTool;
  colors: AppColors;
  tones: Record<string, string>;
  onPress: () => void;
  favorite?: boolean;
  onToggleFavorite?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
  highlightedQuery?: string;
  meta?: string;
}) {
  const category = getCategory(tool.category);
  const tone = tones[tool.category] ?? "#242424";
  const glyph = toolGlyphs[tool.id] ?? tool.category.slice(0, 2).toUpperCase();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${tool.name}. ${tool.description}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 13,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View
        style={{
          width: 46,
          height: 46,
          borderRadius: 14,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: tone,
        }}
      >
        <Text
          style={{
            color: tierInk(tone),
            fontWeight: "800",
            fontSize: glyph.length > 2 ? 10.5 : glyph.length === 2 ? 12.5 : 17,
            letterSpacing: -0.4,
          }}
        >
          {glyph}
        </Text>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text
          numberOfLines={1}
          style={{
            color: colors.text,
            fontWeight: "700",
            fontSize: 15.5,
            letterSpacing: -0.2,
          }}
        >
          {highlightedQuery
            ? highlightedQuery.length > 0
              ? highlightRanges(tool.name, highlightedQuery).map(
                  (part, index) => (
                    <Text
                      key={index}
                      style={
                        part.match
                          ? {
                              backgroundColor: colors.accent,
                              color: colors.accentInk,
                            }
                          : undefined
                      }
                    >
                      {part.text}
                    </Text>
                  ),
                )
              : tool.name
            : tool.name}
        </Text>
        <Text
          numberOfLines={2}
          style={{ color: colors.muted, fontSize: 12.5, lineHeight: 17 }}
        >
          {highlightedQuery
            ? highlightRanges(tool.description, highlightedQuery).map(
                (part, index) => (
                  <Text
                    key={index}
                    style={
                      part.match
                        ? {
                            backgroundColor: colors.accent,
                            color: colors.accentInk,
                          }
                        : undefined
                    }
                  >
                    {part.text}
                  </Text>
                ),
              )
            : tool.description}
        </Text>
        <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
          {meta ?? `${category?.name ?? tool.category} · Runs locally`}
        </Text>
      </View>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={removeLabel ?? `Remove ${tool.name}`}
          onPress={onRemove}
          hitSlop={8}
          style={{
            width: 44,
            height: 44,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 12,
          }}
        >
          <Text style={{ color: colors.muted, fontSize: 22 }}>×</Text>
        </Pressable>
      ) : onToggleFavorite ? (
        <FavoriteStar
          selected={Boolean(favorite)}
          onPress={onToggleFavorite}
          toolName={tool.name}
        />
      ) : (
        <Text style={{ color: colors.muted, fontSize: 20, marginRight: 2 }}>
          ›
        </Text>
      )}
    </Pressable>
  );
}

export function highlightRanges(text: string, query: string) {
  const q = query.trim();
  if (!q) return [{ text, match: false }];
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const parts: { text: string; match: boolean }[] = [];
  let index = 0;
  while (index < text.length) {
    const found = lower.indexOf(needle, index);
    if (found === -1) {
      parts.push({ text: text.slice(index), match: false });
      break;
    }
    if (found > index)
      parts.push({ text: text.slice(index, found), match: false });
    parts.push({ text: text.slice(found, found + q.length), match: true });
    index = found + q.length;
  }
  return parts;
}

const styles = StyleSheet.create({
  brandHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 10,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
});
