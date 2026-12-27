const MESSAGE_MAX_LENGTH = 300;
const CODE_LOCATION_MAX_LENGTH = 200;
const CODE_LOCATIONS_MAX = 20;

// コードに書いた名前だけに合わせ、盤面の値や駒の記号を通さない。
const codeName = "[A-Za-z_$][\\w$]*(?:\\.[A-Za-z_$][\\w$]*)*";
const assetPath = "(?:https?://[^/\\s]+)?(/assets/[\\w.-]+)";

/** ブラウザ・React・このアプリの、値を含まない決まった文。括弧で囲んだ部分だけを残す。 */
const knownMessages: readonly RegExp[] = [
  /^(Cannot (?:read|set) properties of (?:undefined|null))( \((?:reading|setting) '[a-z][A-Za-z]+'\))?/,
  /^((?:undefined|null) is not an object)( \(evaluating '[\w$.?()[\], ]+'\))?/,
  new RegExp(
    `^((?:\\(intermediate value\\)\\.)?${codeName}(?:\\(\\.\\.\\.\\))? is not (?:a function|a constructor|defined|iterable))`,
  ),
  new RegExp(`^(Can't find variable: ${codeName})`),
  new RegExp(`^(Cannot access '${codeName}' before initialization)`),
  /^(Cannot access uninitialized variable)/,
  /^(Cannot destructure property)/,
  /^(Cannot convert undefined or null to object)/,
  /^(Assignment to constant variable)/,
  /^(Attempted to assign to readonly property)/,
  /^(Invalid array length)/,
  /^(Maximum call stack size exceeded)/,
  /^(Out of memory)/,
  /^(Unexpected end of JSON input)/,
  /^(Unexpected (?:token|identifier|string|number))/,
  /^(JSON Parse error)/,
  /^(Converting circular structure to JSON)/,
  /^(Minified React error #\d{1,4})/,
  /^(HTTP \d{3})$/,
  new RegExp(
    `^(Failed to fetch dynamically imported module|error loading dynamically imported module)(?:(: )${assetPath})?`,
  ),
  new RegExp(`^(Unable to preload CSS for )${assetPath}`),
  new RegExp(`^(Failed to load <[a-z]{1,10}>: )${assetPath}$`),
  /^(Importing a module script failed)/,
  /^(Failed to fetch|Load failed|NetworkError when attempting to fetch resource)/,
  /^(Failed to execute '[A-Za-z]+' on '[A-Za-z0-9]+')/,
  /^(The quota has been exceeded)/,
  /^(The operation is insecure)/,
  /^(The operation was aborted|The user aborted a request|signal timed out)/,
  /^(Unable to decode audio data)/,
];

export function redactErrorMessage(message: string): string | null {
  for (const pattern of knownMessages) {
    const kept = pattern.exec(message)?.slice(1).join("");
    if (kept) {
      return kept.slice(0, MESSAGE_MAX_LENGTH);
    }
  }
  return null;
}

export function selectCodeLocations(locations: readonly unknown[]): string[] {
  return locations
    .filter(
      (location): location is string =>
        typeof location === "string" &&
        location.length <= CODE_LOCATION_MAX_LENGTH &&
        /^\/assets\/[\w.-]+\.js:\d+:\d+$/.test(location),
    )
    .slice(0, CODE_LOCATIONS_MAX);
}
