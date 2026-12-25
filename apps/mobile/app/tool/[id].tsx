import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Clipboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Crypto from "expo-crypto";
import * as Haptics from "expo-haptics";
import {
  getCategory,
  getRelatedTools,
  getTool,
  type Field,
  type RegisteredTool,
} from "@utilora/tool-registry";
import { execute, type ExecutionState } from "@utilora/tool-runtime";
import { pickFile, shareResult } from "../../platform";
import { usePreferences } from "../../preferences";
import { useTheme } from "../../theme";
import {
  ActionButton,
  Badge,
  Card,
  Chip,
  SectionHeader,
  ToolRow as RelatedToolRow,
  tierInk,
  toolGlyphs,
} from "../../components/ui";
import { NativeResult, resultToText } from "../../components/tool-result";
import {
  addSavedResult,
  createCollectionRecord,
  getCollections,
  getLocalTools,
  recordRecentTool,
  setCollectionTool,
  toggleFavoriteState,
  type CollectionRow,
} from "../../data";

const MODE_FIELDS: Record<string, string[]> = {
  percentage_calculator: ["mode"],
  json_formatter: ["mode"],
  base64_converter: ["mode"],
  url_converter: ["mode"],
  csv_inspector: ["header"],
};

const UNIT_LABELS: Record<string, string> = {
  m: "Meters (m)",
  km: "Kilometers (km)",
  cm: "Centimeters (cm)",
  mm: "Millimeters (mm)",
  mi: "Miles (mi)",
  ft: "Feet (ft)",
  in: "Inches (in)",
  kg: "Kilograms (kg)",
  g: "Grams (g)",
  lb: "Pounds (lb)",
  oz: "Ounces (oz)",
  C: "Celsius (°C)",
  F: "Fahrenheit (°F)",
  K: "Kelvin (K)",
};

const OPTION_LABELS: Record<string, Record<string, Record<string, string>>> = {
  percentage_calculator: {
    mode: {
      of: "Percentage of",
      change: "Percentage change",
      difference: "Percentage difference",
    },
  },
  json_formatter: {
    mode: { format: "Format", minify: "Minify", validate: "Validate" },
  },
  base64_converter: {
    mode: {
      encode: "Encode text",
      decode: "Decode to text",
      "decode-bytes": "Decode to bytes",
    },
  },
  url_converter: {
    mode: { encode: "Encode", decode: "Decode" },
  },
  csv_inspector: {
    header: {
      yes: "First row is a header",
      no: "No header row",
      auto: "Detect automatically",
    },
  },
  unit_converter: {
    from: UNIT_LABELS,
    to: UNIT_LABELS,
  },
};

const PLACEHOLDERS: Record<string, string> = {
  "qr_generator:text": "https://utilora.com",
  "json_formatter:text": '{"hello":1}',
  "word_counter:text": "Paste or type your text here…",
  "csv_inspector:text": "name,age\nAda,36\nLin,",
  "base64_converter:text": "Type text to encode, or paste Base64 to decode…",
  "url_converter:text": "hello world",
  "text_diff:before": "Original text…",
  "text_diff:after": "Updated text…",
  "sha256_checksum:text": "Type or paste text…",
};

const MULTILINE_ROWS: Record<string, number> = {
  "word_counter:text": 7,
  "json_formatter:text": 8,
  "csv_inspector:text": 8,
  "base64_converter:text": 7,
  "url_converter:text": 5,
  "text_diff:before": 7,
  "text_diff:after": 7,
  "sha256_checksum:text": 4,
};

const MONO_TOOLS = new Set([
  "json_formatter",
  "base64_converter",
  "url_converter",
  "text_diff",
  "csv_inspector",
]);

function buildInitialInputs(tool?: RegisteredTool) {
  const result: Record<string, unknown> = {};
  if (!tool) return result;
  const example = tool.example as Record<string, unknown>;
  for (const field of tool.fields) {
    const value = example[field.key];
    if (field.kind === "number" && typeof value === "number")
      result[field.key] = String(value);
    else if (value !== undefined) result[field.key] = value;
    else if (field.kind === "select")
      result[field.key] = field.options?.[0] ?? "";
    else result[field.key] = "";
  }
  for (const [key, value] of Object.entries(example)) {
    if (!(key in result))
      result[key] = typeof value === "number" ? String(value) : value;
  }
  return result;
}

function unitGroup(unit: string) {
  if (["C", "F", "K"].includes(unit)) return "temperature";
  if (["kg", "g", "lb", "oz"].includes(unit)) return "mass";
  return "length";
}

function optionLabel(toolId: string, fieldKey: string, value: string) {
  return OPTION_LABELS[toolId]?.[fieldKey]?.[value] ?? value;
}

function friendlyRuntimeError(toolId: string, code: string, message: string) {
  if (code === "INPUT_LIMIT")
    return "The input is too large for this tool. Shorten it and try again.";
  if (code === "OUTPUT_LIMIT")
    return "The result is too large to display. Reduce the input size.";
  if (code === "TIMEOUT")
    return "The tool took too long and was stopped. Try a smaller input.";
  if (toolId === "json_formatter")
    return "That is not valid JSON. Check brackets, quotes and commas.";
  if (toolId === "base64_converter")
    return "The input is not valid Base64 for this mode. Check characters and = padding.";
  if (toolId === "url_converter")
    return "The input contains an invalid percent-encoding sequence.";
  if (toolId === "csv_inspector")
    return "The CSV could not be parsed. Check quotes, commas and delimiters.";
  if (toolId === "image_inspector")
    return "Unsupported or invalid image. Choose a PNG, GIF or JPEG file.";
  return (
    message ||
    "The tool could not process this input. Check the values and try again."
  );
}

const stageLabels: Record<ExecutionState, string> = {
  validating: "Checking your input…",
  preparing: "Preparing the tool…",
  processing: "Processing locally…",
  completed: "Finishing…",
  failed: "Something went wrong",
  cancelled: "Cancelling…",
  "timed-out": "Timed out",
};

export default function ToolScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const toolId = rawId ?? "";
  const tool = getTool(toolId);
  const router = useRouter();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { colors, tones } = useTheme();
  const { saveRecentTools } = usePreferences();

  const initialInputs = useMemo(() => buildInitialInputs(tool), [tool]);
  const [inputs, setInputs] = useState<Record<string, unknown>>(initialInputs);
  const [fileInfo, setFileInfo] = useState<{
    key: string;
    name: string;
    size: number;
    type: string;
  } | null>(null);
  const [result, setResult] = useState<{
    output: unknown;
    text: string;
    payload: Record<string, unknown>;
    durationMs: number;
  } | null>(null);
  const [favorite, setFavorite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<ExecutionState | null>(null);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saveMessage, setSaveMessage] = useState("");
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [newCollection, setNewCollection] = useState("");
  const [collectionError, setCollectionError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  async function reloadCollections() {
    try {
      setCollections(await getCollections(db));
    } catch {
      setCollections([]);
    }
  }

  useEffect(() => {
    if (!tool) return;
    setInputs(buildInitialInputs(tool));
    setFileInfo(null);
    setResult(null);
    setError("");
    setFieldErrors({});
    setSaveMessage("");
    setStatusMessage("");
    void getLocalTools(db).then((local) => {
      setFavorite(local.favorites.includes(tool.id));
    });
    if (saveRecentTools) void recordRecentTool(db, tool.id);
    void reloadCollections();
    // Only reset when the tool route changes.
  }, [tool?.id, db]);

  if (!tool) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          padding: 24,
          justifyContent: "center",
          gap: 14,
        }}
      >
        <Stack.Screen options={{ title: "Tool unavailable" }} />
        <Text style={{ color: colors.text, fontSize: 24, fontWeight: "700" }}>
          Tool unavailable.
        </Text>
        <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>
          This tool is not published in the registry or the link is outdated.
        </Text>
        <ActionButton
          label="Explore published tools"
          onPress={() => router.replace("/explore")}
          colors={colors}
        />
      </View>
    );
  }

  const category = getCategory(tool.category);
  const tone = tones[tool.category] ?? "#242424";
  const glyph = toolGlyphs[tool.id] ?? tool.category.slice(0, 2).toUpperCase();
  const modeFields = MODE_FIELDS[tool.id] ?? [];
  const related = getRelatedTools(tool, 4);

  function clearFeedback() {
    setError("");
    setFieldErrors({});
    setStatusMessage("");
    setSaveMessage("");
  }

  function update(key: string, value: unknown) {
    clearFeedback();
    setResult(null);
    if (tool!.id === "sha256_checksum") {
      setFileInfo(null);
      setInputs((current) => {
        const next: Record<string, unknown> = {
          ...current,
          text: String(value),
        };
        delete next.bytes;
        return next;
      });
      return;
    }
    setInputs((current) => ({ ...current, [key]: value }));
  }

  function resetAll() {
    abortRef.current?.abort();
    setInputs(buildInitialInputs(tool));
    setFileInfo(null);
    setResult(null);
    setBusy(false);
    setStage(null);
    clearFeedback();
  }

  async function chooseFile(field: Field) {
    clearFeedback();
    try {
      const file = await pickFile();
      if (!file) return;
      const bytes = [...file.bytes];
      setInputs((current) => {
        const next = { ...current, [field.key]: bytes };
        if (tool!.id === "sha256_checksum") delete next.text;
        return next;
      });
      setFileInfo({
        key: field.key,
        name: file.name,
        size: file.size,
        type: file.mime,
      });
      setResult(null);
      void Haptics.selectionAsync();
    } catch (cause) {
      const message =
        cause instanceof Error && /limit/i.test(cause.message)
          ? "That file is larger than 1 MB. Choose a smaller file."
          : "The file could not be read. Try choosing it again.";
      setFieldErrors({ [field.key]: message });
      setError(message);
    }
  }

  function clearFile(key: string) {
    clearFeedback();
    setFileInfo(null);
    setResult(null);
    setInputs((current) => {
      const next = { ...current };
      delete next[key];
      if (tool!.id === "sha256_checksum") next.text = "";
      return next;
    });
  }

  function validate() {
    const errors: Record<string, string> = {};
    const payload: Record<string, unknown> = {};
    for (const field of tool!.fields) {
      const raw = inputs[field.key];
      if (field.kind === "number") {
        const textValue =
          typeof raw === "string" ? raw.trim() : String(raw ?? "");
        const numeric = Number(textValue);
        if (textValue === "" || !Number.isFinite(numeric))
          errors[field.key] = "Enter a valid number.";
        else payload[field.key] = numeric;
      } else if (field.kind === "select") {
        const value = String(raw ?? "");
        if (!field.options?.includes(value))
          errors[field.key] = "Choose an option.";
        else payload[field.key] = value;
      } else if (field.kind === "text") {
        payload[field.key] = String(raw ?? "");
      } else if (field.kind === "file") {
        if (Array.isArray(raw)) payload[field.key] = raw;
      }
    }

    if (
      tool!.id === "percentage_calculator" &&
      payload.mode === "change" &&
      typeof payload.a === "number" &&
      payload.a === 0
    ) {
      errors.a = "The starting value must not be 0 for percentage change.";
    }

    if (tool!.id === "unit_converter" && !errors.from && !errors.to) {
      const from = String(payload.from ?? "");
      const to = String(payload.to ?? "");
      if (unitGroup(from) !== unitGroup(to)) {
        errors.to = "Choose a unit from the same measurement family.";
      } else if (
        unitGroup(from) === "temperature" &&
        typeof payload.value === "number" &&
        ((from === "K" && payload.value < 0) ||
          (from === "C" && payload.value < -273.15) ||
          (from === "F" && payload.value < -459.67))
      ) {
        errors.value = "Temperature cannot be below absolute zero.";
      }
    }

    if (tool!.id === "json_formatter" && !errors.text) {
      try {
        JSON.parse(String(payload.text ?? ""));
      } catch {
        errors.text =
          "That does not look like valid JSON. Check brackets, quotes and commas.";
      }
    }

    if (
      tool!.id === "base64_converter" &&
      payload.mode !== "encode" &&
      !errors.text
    ) {
      const value = String(payload.text ?? "");
      if (
        !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
          value,
        )
      )
        errors.text = "Enter valid standard Base64 with correct = padding.";
    }

    if (
      tool!.id === "url_converter" &&
      payload.mode === "decode" &&
      !errors.text
    ) {
      try {
        decodeURIComponent(String(payload.text ?? ""));
      } catch {
        errors.text =
          "This input contains an invalid percent-encoding sequence.";
      }
    }

    if (tool!.id === "sha256_checksum") {
      const hasText = typeof inputs.text === "string";
      const hasBytes = Array.isArray(inputs.bytes);
      if (hasText === hasBytes)
        errors.bytes = hasText
          ? "Clear the text first, or use the text input only."
          : "Type some text or choose a file.";
    }

    if (
      tool!.id === "image_inspector" &&
      !Array.isArray(inputs.bytes) &&
      !errors.bytes
    ) {
      errors.bytes = "Choose a PNG, GIF or JPEG image first.";
    }

    if (tool!.id === "qr_generator") {
      if (!String(payload.text ?? "").trim())
        errors.text = "Enter text or a URL to encode.";
      if (
        typeof payload.size !== "number" ||
        !Number.isInteger(payload.size) ||
        payload.size < 128 ||
        payload.size > 1024
      )
        errors.size = "Choose a whole number from 128 to 1024.";
    }

    if (tool!.id === "uuid_generator") {
      if (
        typeof payload.count !== "number" ||
        !Number.isInteger(payload.count) ||
        payload.count < 1 ||
        payload.count > 1000
      )
        errors.count = "Choose a whole number from 1 to 1000.";
    }

    if (Object.keys(errors).length === 0) {
      const parsed = tool!.input.safeParse(payload);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const key = typeof issue.path[0] === "string" ? issue.path[0] : "";
          if (!key) {
            errors.bytes =
              issue.message ||
              "Check the highlighted fields before running the tool.";
          } else if (!errors[key]) {
            errors[key] = issue.message || "Check this value.";
          }
        }
      }
    }
    return { payload, errors };
  }

  async function run() {
    if (busy) return;
    clearFeedback();
    setResult(null);
    const { payload, errors } = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError("Check the highlighted fields before running the tool.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setStage("validating");
    try {
      const outcome = await execute(tool!.id, payload, {
        environment: "native",
        randomUUID: () => Crypto.randomUUID(),
        signal: controller.signal,
        onState: setStage,
      });
      if (outcome.state === "completed") {
        setResult({
          output: outcome.output,
          payload,
          text: resultToText(tool!.id, outcome.output, payload),
          durationMs: outcome.durationMs,
        });
        setStatusMessage("Completed locally.");
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        );
      } else if (outcome.state === "cancelled") {
        setStatusMessage("Execution cancelled. Your inputs are still here.");
      } else {
        setError(
          friendlyRuntimeError(
            tool!.id,
            outcome.error.code,
            outcome.error.message,
          ),
        );
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    } catch {
      setError(
        "The tool could not run on this device. Check the inputs and try again.",
      );
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  async function toggleFavorite() {
    const next = await toggleFavoriteState(db, tool!.id);
    setFavorite(next);
    void Haptics.selectionAsync();
  }

  async function createCollection() {
    const name = newCollection.trim();
    if (!name) {
      setCollectionError("Give the collection a name.");
      return;
    }
    try {
      const id = Crypto.randomUUID();
      await createCollectionRecord(db, { id, name: name.slice(0, 80) });
      await setCollectionTool(db, id, tool!.id, true);
      setNewCollection("");
      setCollectionError("");
      await reloadCollections();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setCollectionError("The collection could not be created.");
    }
  }

  async function toggleCollection(collection: CollectionRow) {
    const selected = collection.tool_ids.includes(tool!.id);
    await setCollectionTool(db, collection.id, tool!.id, !selected);
    void Haptics.selectionAsync();
    await reloadCollections();
  }

  function copyResult() {
    if (!result) return;
    Clipboard.setString(result.text);
    setStatusMessage("Result copied to clipboard.");
    void Haptics.selectionAsync();
  }

  async function saveResult() {
    if (!result) return;
    try {
      await addSavedResult(db, {
        id: Crypto.randomUUID(),
        toolId: tool!.id,
        name: tool!.name,
        value: result.text,
      });
      setSaveMessage("Saved in Workspace.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setSaveMessage("Could not save the result on this device.");
    }
  }

  function share() {
    if (!result) return;
    void shareResult(
      result.text,
      tool!.id === "qr_generator" ? "svg" : "txt",
    ).catch(() =>
      Alert.alert(
        "Sharing unavailable",
        "This result could not be shared on this device. You can still copy it.",
      ),
    );
  }

  function renderFieldError(key: string) {
    if (!fieldErrors[key]) return null;
    return (
      <Text style={{ color: colors.error, fontSize: 12.5 }}>
        {fieldErrors[key]}
      </Text>
    );
  }

  function renderFileField(field: Field) {
    const isSelected = fileInfo?.key === field.key;
    const exampleLoaded = Array.isArray(inputs[field.key]) && !isSelected;
    return (
      <View key={field.key} style={{ gap: 7 }}>
        <Text style={[styles.label, { color: colors.text }]}>
          {field.label}
        </Text>
        {isSelected && fileInfo ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              padding: 12,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                numberOfLines={1}
                style={{ color: colors.text, fontWeight: "600" }}
              >
                {fileInfo.name}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                {Math.ceil(fileInfo.size / 1024)} KB · {fileInfo.type}
              </Text>
            </View>
            <ActionButton
              label="Remove"
              variant="secondary"
              colors={colors}
              onPress={() => clearFile(field.key)}
              style={{ minHeight: 38, paddingVertical: 8 }}
            />
          </View>
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Choose ${field.label}`}
              onPress={() => void chooseFile(field)}
              style={({ pressed }) => ({
                minHeight: 86,
                borderRadius: 16,
                borderWidth: 1.5,
                borderStyle: "dashed",
                borderColor: fieldErrors[field.key]
                  ? colors.error
                  : colors.border,
                backgroundColor: colors.background,
                alignItems: "center",
                justifyContent: "center",
                padding: 14,
                gap: 4,
                opacity: pressed ? 0.82 : 1,
              })}
            >
              <Text
                style={{ color: colors.text, fontWeight: "600", fontSize: 14 }}
              >
                {exampleLoaded ? "Choose a different file" : "Choose a file"}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                PNG, GIF or JPEG · up to 1 MB · stays on device
              </Text>
            </Pressable>
            {exampleLoaded && (
              <View style={styles.rowBetween}>
                <Text style={{ color: colors.muted, fontSize: 12, flex: 1 }}>
                  {tool!.id === "image_inspector"
                    ? "A small example GIF is loaded and ready."
                    : "Example data is ready."}
                </Text>
                <ActionButton
                  label="Clear example"
                  variant="ghost"
                  colors={colors}
                  onPress={() => clearFile(field.key)}
                  style={{ minHeight: 34, paddingVertical: 5 }}
                />
              </View>
            )}
          </>
        )}
        {renderFieldError(field.key)}
      </View>
    );
  }

  function renderField(field: Field) {
    const key = field.key;
    const selectedValue = String(inputs[key] ?? "");

    if (field.kind === "file") return renderFileField(field);

    if (field.kind === "select") {
      return (
        <View key={key} style={{ gap: 7 }}>
          <Text style={[styles.label, { color: colors.text }]}>
            {field.label}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
            {field.options?.map((option) => (
              <Chip
                key={option}
                label={optionLabel(tool!.id, key, option)}
                selected={selectedValue === option}
                onPress={() => update(key, option)}
                colors={colors}
              />
            ))}
          </View>
          {renderFieldError(key)}
        </View>
      );
    }

    if (field.kind === "number") {
      const display = String(inputs[key] ?? "");
      return (
        <View key={key} style={{ gap: 7 }}>
          <Text style={[styles.label, { color: colors.text }]}>
            {field.label}
          </Text>
          <TextInput
            accessibilityLabel={field.label}
            value={display}
            onChangeText={(value) => update(key, value)}
            keyboardType={
              Platform.OS === "ios" ? "numbers-and-punctuation" : "numeric"
            }
            placeholderTextColor={colors.muted}
            style={[
              styles.input,
              {
                color: colors.text,
                backgroundColor: colors.background,
                borderColor: fieldErrors[key] ? colors.error : colors.border,
              },
            ]}
          />
          {renderFieldError(key)}
        </View>
      );
    }

    const singleLine = tool!.id === "qr_generator" && key === "text";
    const rows = MULTILINE_ROWS[`${tool!.id}:${key}`] ?? 4;
    const placeholder = PLACEHOLDERS[`${tool!.id}:${key}`] ?? "";
    const mono = MONO_TOOLS.has(tool!.id);
    return (
      <View key={key} style={{ gap: 7 }}>
        <Text style={[styles.label, { color: colors.text }]}>
          {field.label}
        </Text>
        <TextInput
          accessibilityLabel={field.label}
          value={String(inputs[key] ?? "")}
          onChangeText={(value) => update(key, value)}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          multiline={!singleLine}
          numberOfLines={singleLine ? 1 : rows}
          textAlignVertical={singleLine ? "center" : "top"}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          style={[
            styles.input,
            !singleLine && {
              minHeight: Math.max(88, rows * 23),
              paddingTop: 11,
            },
            mono && { fontFamily: "Courier", fontSize: 13 },
            {
              color: colors.text,
              backgroundColor: colors.background,
              borderColor: fieldErrors[key] ? colors.error : colors.border,
            },
          ]}
        />
        {renderFieldError(key)}
      </View>
    );
  }

  const modeFieldList = tool.fields.filter((field) =>
    modeFields.includes(field.key),
  );
  const dataFields = tool.fields.filter(
    (field) => !modeFields.includes(field.key),
  );

  return (
    <>
      <Stack.Screen options={{ title: tool.name }} />
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: colors.background }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 92 : 0}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: 28 + insets.bottom },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}
          >
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: 16,
                backgroundColor: tone,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  color: tierInk(tone),
                  fontWeight: "800",
                  fontSize: glyph.length > 2 ? 11 : 15,
                }}
              >
                {glyph}
              </Text>
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[styles.eyebrow, { color: colors.muted }]}>
                {category?.name ?? tool.category} · v{tool.version}
              </Text>
              <Text
                accessibilityRole="header"
                style={{
                  color: colors.text,
                  fontSize: 24,
                  lineHeight: 28,
                  fontWeight: "700",
                  letterSpacing: -0.8,
                }}
              >
                {tool.name}
              </Text>
              <Text
                style={{ color: colors.muted, fontSize: 13.5, lineHeight: 19 }}
              >
                {tool.description}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 6,
                  marginTop: 4,
                }}
              >
                <Badge label="Runs locally" tone="success" colors={colors} />
                <Badge label="Guest-first" tone="outline" colors={colors} />
                <Badge
                  label={`${tool.credits} credit / API call`}
                  tone="outline"
                  colors={colors}
                />
              </View>
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <ActionButton
              label={favorite ? "★ Favorited" : "☆ Add favorite"}
              accessibilityLabel={
                favorite ? "Favorited. Remove favorite" : "Add favorite"
              }
              variant="secondary"
              colors={colors}
              onPress={() => void toggleFavorite()}
              style={{ flex: 1 }}
            />
            <ActionButton
              label="Reset tool"
              variant="ghost"
              colors={colors}
              onPress={resetAll}
              style={{ flex: 1 }}
            />
          </View>

          <Card colors={colors} style={{ gap: 14 }}>
            <View style={styles.rowBetween}>
              <View>
                <Text
                  style={{
                    color: colors.text,
                    fontWeight: "700",
                    fontSize: 18,
                  }}
                >
                  Input
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12.5 }}>
                  {tool.fields.length}{" "}
                  {tool.fields.length === 1 ? "field" : "fields"} · validated
                  locally
                </Text>
              </View>
              <Badge label="Local" tone="outline" colors={colors} />
            </View>
            {modeFieldList.map((field) => renderField(field))}
            {tool.id === "unit_converter" ? (
              <>
                {dataFields
                  .filter((field) => field.key === "value")
                  .map((field) => renderField(field))}
                <View style={{ gap: 7 }}>
                  <Text style={[styles.label, { color: colors.text }]}>
                    From
                  </Text>
                  <View
                    style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
                  >
                    {dataFields
                      .find((field) => field.key === "from")
                      ?.options?.map((option) => (
                        <Chip
                          key={option}
                          label={optionLabel(tool.id, "from", option)}
                          selected={String(inputs.from) === option}
                          onPress={() => update("from", option)}
                          colors={colors}
                        />
                      ))}
                  </View>
                  {renderFieldError("from")}
                </View>
                <ActionButton
                  label="Swap units"
                  variant="secondary"
                  colors={colors}
                  onPress={() => {
                    clearFeedback();
                    setResult(null);
                    setInputs((current) => ({
                      ...current,
                      from: current.to,
                      to: current.from,
                    }));
                  }}
                />
                <View style={{ gap: 7 }}>
                  <Text style={[styles.label, { color: colors.text }]}>To</Text>
                  <View
                    style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
                  >
                    {dataFields
                      .find((field) => field.key === "to")
                      ?.options?.map((option) => (
                        <Chip
                          key={option}
                          label={optionLabel(tool.id, "to", option)}
                          selected={String(inputs.to) === option}
                          onPress={() => update("to", option)}
                          colors={colors}
                        />
                      ))}
                  </View>
                  {renderFieldError("to")}
                </View>
              </>
            ) : (
              dataFields.map((field) => renderField(field))
            )}

            {error ? (
              <View
                style={{
                  padding: 12,
                  borderRadius: 13,
                  backgroundColor: colors.soft,
                  borderWidth: 1,
                  borderColor: colors.error,
                }}
              >
                <Text
                  accessibilityRole="alert"
                  style={{ color: colors.error, fontSize: 13, lineHeight: 19 }}
                >
                  {error}
                </Text>
              </View>
            ) : null}

            <View style={{ flexDirection: "row", gap: 8 }}>
              <ActionButton
                label={busy ? "Processing…" : `Run ${tool.name.toLowerCase()}`}
                onPress={() => void run()}
                colors={colors}
                disabled={busy}
                style={{ flex: 1 }}
              />
              <ActionButton
                label="Cancel"
                variant="secondary"
                colors={colors}
                onPress={() => abortRef.current?.abort()}
                disabled={!busy}
                style={{ flex: 1 }}
              />
            </View>
            {busy && (
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 9 }}
              >
                <ActivityIndicator color={colors.muted} />
                <Text style={{ color: colors.muted, fontSize: 13 }}>
                  {stage ? stageLabels[stage] : "Working…"}
                </Text>
              </View>
            )}
            {!busy && statusMessage && !result ? (
              <Text style={{ color: colors.muted, fontSize: 12.5 }}>
                {statusMessage}
              </Text>
            ) : null}
          </Card>

          <Card colors={colors} style={{ gap: 12 }}>
            <View style={styles.rowBetween}>
              <View>
                <Text
                  style={{
                    color: colors.text,
                    fontWeight: "700",
                    fontSize: 18,
                  }}
                >
                  Result
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12.5 }}>
                  {result
                    ? "Review, copy, save or share this result."
                    : "Run the tool to see output here."}
                </Text>
              </View>
              <Badge label="On device" tone="outline" colors={colors} />
            </View>
            {result ? (
              <>
                <NativeResult
                  toolId={tool.id}
                  output={result.output}
                  payload={result.payload}
                  colors={colors}
                />
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}
                >
                  <ActionButton
                    label="Copy result"
                    variant="secondary"
                    colors={colors}
                    onPress={copyResult}
                    style={{ flexGrow: 1 }}
                  />
                  <ActionButton
                    label="Save result"
                    variant="secondary"
                    colors={colors}
                    onPress={() => void saveResult()}
                    style={{ flexGrow: 1 }}
                  />
                  <ActionButton
                    label="Share"
                    variant="secondary"
                    colors={colors}
                    onPress={share}
                    style={{ flexGrow: 1 }}
                  />
                </View>
                {saveMessage ? (
                  <Text
                    style={{
                      color: saveMessage.startsWith("Saved")
                        ? colors.success
                        : colors.error,
                      fontSize: 12.5,
                    }}
                  >
                    {saveMessage}
                  </Text>
                ) : null}
                {statusMessage && result ? (
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    {statusMessage}
                  </Text>
                ) : null}
                <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                  Completed in{" "}
                  {result.durationMs < 1
                    ? "< 1"
                    : Math.round(result.durationMs)}{" "}
                  ms · Inputs never leave this device
                </Text>
              </>
            ) : (
              <View
                style={{
                  alignItems: "center",
                  justifyContent: "center",
                  paddingVertical: 28,
                  paddingHorizontal: 16,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderStyle: "dashed",
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                  gap: 5,
                }}
              >
                <Text
                  style={{
                    color: colors.text,
                    fontWeight: "600",
                    fontSize: 14,
                  }}
                >
                  Your result will appear here.
                </Text>
                <Text
                  style={{
                    color: colors.muted,
                    fontSize: 12.5,
                    textAlign: "center",
                    lineHeight: 18,
                  }}
                >
                  The example input is loaded and ready. Run the tool to compute
                  its output locally.
                </Text>
              </View>
            )}
          </Card>

          <Card colors={colors} style={{ gap: 11 }}>
            <SectionHeader title="Collections" colors={colors} />
            {collections.length === 0 ? (
              <Text
                style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}
              >
                No collections yet. Create one here to group this tool with
                others.
              </Text>
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                {collections.map((collection) => (
                  <Chip
                    key={collection.id}
                    label={collection.name}
                    selected={collection.tool_ids.includes(tool.id)}
                    onPress={() => void toggleCollection(collection)}
                    colors={colors}
                  />
                ))}
              </View>
            )}
            <View
              style={{ flexDirection: "row", gap: 8, alignItems: "center" }}
            >
              <TextInput
                accessibilityLabel="New collection name"
                placeholder="New collection name"
                placeholderTextColor={colors.muted}
                value={newCollection}
                maxLength={80}
                onChangeText={(value) => {
                  setNewCollection(value);
                  setCollectionError("");
                }}
                onSubmitEditing={() => void createCollection()}
                style={{
                  flex: 1,
                  minHeight: 44,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: collectionError ? colors.error : colors.border,
                  backgroundColor: colors.background,
                  color: colors.text,
                }}
              />
              <ActionButton
                label="Add"
                variant="secondary"
                colors={colors}
                onPress={() => void createCollection()}
                style={{ minHeight: 44 }}
              />
            </View>
            {collectionError ? (
              <Text style={{ color: colors.error, fontSize: 12.5 }}>
                {collectionError}
              </Text>
            ) : null}
          </Card>

          <Card colors={colors} style={{ gap: 9 }}>
            <Text
              style={{ color: colors.text, fontWeight: "700", fontSize: 17 }}
            >
              How it works & privacy
            </Text>
            <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>
              1. Fill in the fields above or keep the validated example.
            </Text>
            <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>
              2. Run the tool. It executes with the shared Utilora runtime on
              this device.
            </Text>
            <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>
              3. Copy, save or share the result. Saved results stay in local
              SQLite until you delete them.
            </Text>
            <Text
              style={{
                color: colors.muted,
                fontSize: 12.5,
                lineHeight: 18,
                marginTop: 2,
              }}
            >
              Files and text entered here are processed locally and are not
              uploaded. Remote API and MCP execution uses the same contract
              separately and requires an authorized key.
            </Text>
          </Card>

          <View style={{ gap: 9 }}>
            <SectionHeader title="Related tools" colors={colors} />
            {related.map((item) => (
              <RelatedToolRow
                key={item.id}
                tool={item}
                colors={colors}
                tones={tones}
                onPress={() =>
                  router.push({
                    pathname: "/tool/[id]",
                    params: { id: item.id },
                  })
                }
              />
            ))}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 14,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  label: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  input: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
});
