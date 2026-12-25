import lines from "./example-lines.json" with { type: "json" };
import additional from "./python-guides.json" with { type: "json" };
import { z } from "../zod-setup.ts";
import type { Repo } from "./model.ts";
const guideSchema = z
  .object({
    sha: z.string().regex(/^[a-f0-9]{40}$/),
    configuration: z.string().min(50),
    release: z
      .object({
        name: z.string().regex(/^[a-z0-9][a-z0-9._-]*$/i),
        extra: z
          .string()
          .regex(/^[a-z0-9_-]+$/i)
          .optional(),
        version: z.string().regex(/^[0-9][a-z0-9.+-]*$/i),
        tagged: z.boolean(),
        runtime: z.string(),
        dependencies: z.array(z.string()).max(5),
      })
      .strict()
      .optional(),
    summary: z.string(),
    flow: z.array(z.string()),
    assessment: z.string(),
    difficulty: z.enum(["Beginner", "Intermediate"]),
    python: z.number().optional(),
    method: z.string(),
    os: z.array(z.string()).default([]),
    source: z
      .string()
      .regex(/^(?:[\w-]+\/)+[\w.-]+$/)
      .optional(),
    steps: z.array(z.tuple([z.string(), z.string().max(120)])),
    expect: z.string(),
    fix: z.string(),
  })
  .strict();
export type Guide = z.infer<typeof guideSchema>;
const entries: Record<string, Guide> = z.record(z.string(), guideSchema).parse({
  ...additional,
  "psf/requests": {
    configuration:
      "Activate a fresh virtual environment with pip. Use the README’s response example with a public test endpoint and no private credentials. Inspect headers and status before reading JSON. Keep a short timeout for interactive experiments.",
    sha: "76dfda3dbbe33933fa68700320ad889a3b97aa6a",
    summary:
      "Requests turns a web request into a Python object. Send parameters or JSON without building the wire format yourself, then read the response as text or structured data.",
    flow: [
      "Python call",
      "HTTP/1.1 request",
      "Response object",
      "Status and JSON",
    ],
    assessment:
      "Start here for a small script that reads a public feed. Try saving a table of response codes before parsing the body. A successful connection alone tells you little about the data returned.",
    difficulty: "Beginner",
    python: 10,
    method: "pip",
    steps: [
      [
        "Use the interpreter in your active environment to install the library.",
        "python -m pip install requests",
      ],
      [
        "Load the module in that interpreter’s Python prompt.",
        "import requests",
      ],
    ],
    expect:
      "The import should finish quietly. The README’s authentication example also shows how to inspect a JSON response.",
    fix: "If the import fails, check which interpreter the environment selected. For unexpected content, inspect status and content type before decoding.",
  },
  "pallets/flask": {
    configuration:
      "Use a clean virtual environment. Create app.py with the linked minimal application and its root route. Keep the default loopback address for development. Before hosting, review the project’s deployment guidance and select a production WSGI server.",
    sha: "49943b5a94413a530761350f04e896f76e8d620e",
    summary:
      "Flask maps browser requests to Python functions. A small WSGI application can return a page from a single route. Werkzeug and Jinja are part of its web stack.",
    flow: ["Browser", "WSGI app", "Route function", "Page response"],
    assessment:
      "A useful first project is a reading list with a route per book. Flexible project layout makes experiments easy but leaves decisions about storage and access control to you.",
    difficulty: "Beginner",
    python: 11,
    method: "pip",
    source: "docs/installation.rst",
    steps: [
      [
        "Install Flask in an activated virtual environment.",
        "pip install Flask",
      ],
      [
        "Save the README’s simple example as app.py and start its local development server from that folder.",
        "flask run",
      ],
    ],
    expect:
      "Open http://127.0.0.1:5000/ to see the greeting. Keep the development server private.",
    fix: "If the application cannot be found, check the filename, current folder and active environment.",
  },
  "fastapi/fastapi": {
    configuration:
      "Start in a writable uv project. Copy the typed item route and application definition together into main.py. Test a numeric path value and an invalid one separately. Keep automatic reload confined to local development.",
    sha: "7cc661ea2f63568045e62e654fb1f5dc7beabc71",
    summary:
      "FastAPI uses Python type declarations to describe request inputs and build interactive API documentation. The development command locates the application and starts Uvicorn.",
    flow: ["HTTP request", "Uvicorn", "Typed route", "JSON response"],
    assessment:
      "Try a catalog endpoint with numeric item IDs and an optional search term. Explore invalid IDs in the interactive docs. Input validation still leaves authorization and database design to your application.",
    difficulty: "Intermediate",
    python: 11,
    method: "uv",
    steps: [
      [
        "In a uv project, add the standard dependencies for the documented development workflow.",
        'uv add "fastapi[standard]"',
      ],
      [
        "Save the README example as main.py. Start the auto-reloading development server.",
        "uv run fastapi dev",
      ],
    ],
    expect:
      "Visit http://127.0.0.1:8000/docs to try the item route. The example returns the item ID and optional query.",
    fix: "If discovery fails, confirm main.py defines the FastAPI application and that uv is running in the same project.",
  },
  "astral-sh/ruff": {
    configuration:
      "Use a clean checkout with a known baseline. Check the project configuration for selected rules and exclusions. Run the diagnostic step before allowing any automatic fixes, then compare the findings with the project’s Python target.",
    sha: "c43b2afd786a3169a2dae50238f41932bfa81474",
    summary:
      "Ruff checks Python source for code issues and also formats it. Its implementation is in Rust. Linting and formatting have separate entry points so you can inspect findings before deciding on edits.",
    flow: ["Python files", "Ruff check", "Lint diagnostics"],
    assessment:
      "Try it on one small package and classify the warnings before changing team defaults. Formatting can rewrite files. Review changes in version control.",
    difficulty: "Beginner",
    python: 7,
    method: "pip",
    steps: [
      [
        "Install the command line package into your active environment.",
        "pip install ruff",
      ],
      [
        "From the project directory, check the current tree for lint findings.",
        "ruff check",
      ],
    ],
    expect:
      "Inspect reported violations or a clean check. A clean lint run says nothing about test coverage.",
    fix: "If too many files are included, start from a smaller folder or use the path examples in the README.",
  },
  "encode/httpx": {
    configuration:
      "Use an active virtual environment and a network that permits the example request. Start with the synchronous library and a public URL. Avoid credentials and check the response headers before handling its body.",
    sha: "e347fb5e93b91f7cf63a575f595f33db8d90fe20",
    summary:
      "HTTPX gives Python programs synchronous and asynchronous ways to call web services. It supports HTTP/1.1 and HTTP/2. The optional command line client is a separate installation choice.",
    flow: ["Client call", "HTTP transport", "Response", "Headers and body"],
    assessment:
      "Useful when a script might grow into an async service. Compare response headers from two public endpoints. Protocol support alone does not establish which protocol a particular connection negotiated.",
    difficulty: "Intermediate",
    python: 10,
    method: "pip",
    steps: [
      ["Install the Python library.", "pip install httpx"],
      ["Load it at a Python prompt.", "import httpx"],
      [
        "With network access, send the example request to example.org.",
        "r = httpx.get('https://www.example.org/')",
      ],
      ["Inspect the HTTP status.", "r.status_code"],
    ],
    expect: "The documented example returns 200. Network responses can vary.",
    fix: "If the command line program is missing, check the README for the optional CLI extra. For a failed request check network access.",
  },
  "pallets/click": {
    configuration:
      "Use a virtual environment and a terminal that supports interactive input. Keep the option decorator, prompt and function invocation together in hello.py. Use fictional input and check how the option changes repetition.",
    sha: "656c391b60c93f2cb052967f7e9c66a8d678900d",
    summary:
      "Click turns Python functions into command line programs. Decorators describe options and prompts, and the library generates help. Commands can be grouped or loaded on demand.",
    flow: [
      "Shell arguments",
      "Option parsing",
      "Python function",
      "Terminal output",
    ],
    assessment:
      "Build a small unit converter with a subcommand for each measurement. Prompts are friendly in a terminal but require a noninteractive alternative for automation.",
    difficulty: "Beginner",
    python: 11,
    method: "pip",
    source: "docs/quickstart.md",
    steps: [
      ["Install the package in your project environment.", "pip install click"],
      [
        "Save the README example as hello.py. Run it with the repeat count set to three.",
        "python hello.py --count=3",
      ],
    ],
    expect:
      "Enter a name at the prompt. The program should print three greetings.",
    fix: "If the prompt never appears, compare the option decorators and final function call with the README and check that the shell is interactive.",
  },
  "ollama/ollama": {
    configuration:
      "Choose a local model and check the model terms, download size and device capacity before starting. Use the installer for your platform and keep the service private. Skip cloud options and test with a short non-sensitive message.",
    sha: "e26e8ad74e547a85e3c723c7410cee2ffe87cedf",
    summary:
      "Ollama lets you chat with a model from a terminal or integrate model requests into an application through a REST API. Its documentation distinguishes local and cloud options.",
    flow: ["Terminal or application", "Ollama", "Model", "Reply"],
    assessment:
      "Prototype a local writing assistant with a non-sensitive test prompt. Model weights have their own terms and resource needs. Verify where each model runs before sending private data.",
    difficulty: "Intermediate",
    method: "Installer",
    os: ["macOS", "Windows", "Linux"],
    steps: [
      [
        "Use the manual macOS or Windows download in the README, or follow its Linux manual installation link. Start Ollama. With network access and adequate model storage, open the documented Gemma 4 chat.",
        "ollama run gemma4",
      ],
    ],
    expect:
      "A model chat should open. The README also links the official Docker image and language clients.",
    fix: "If loading fails, check model availability, local free storage and the model’s memory requirements. This guide has no verified GPU or VRAM threshold.",
  },
});
export function guide(r: Repo) {
  const g = Object.hasOwn(entries, r.name) ? entries[r.name] : undefined;
  if (!g || g.sha !== r.details?.sha) return;
  const base = "https://github.com/" + r.name + "/blob/" + g.sha + "/";
  const pkg = g.release;
  const steps = [...g.steps];
  if (pkg) {
    const requirement =
      pkg.name + (pkg.extra ? "[" + pkg.extra + "]" : "") + "==" + pkg.version;
    steps.unshift(
      [
        "Install the specified release in an activated virtual environment. This pin uses pip syntax and publisher metadata.",
        'python -m pip install "' + requirement + '"',
      ],
      [
        "Confirm the installed version and location before continuing.",
        "python -m pip show " + pkg.name,
      ],
    );
  }
  const sources = [
    base + r.details.readme,
    ...(pkg
      ? ["https://pypi.org/pypi/" + pkg.name + "/" + pkg.version + "/json"]
      : []),
    ...(g.python ? [base + "pyproject.toml"] : []),
    ...(g.source ? [base + g.source] : []),
  ];
  const citation = (
    lines as unknown as Record<string, [string, ([number, number] | null)[]]>
  )[r.name];
  const examples = steps.map((_, i) => {
    const entry = citation?.[0] === g.sha ? citation[1][i] : null;
    return entry && sources[entry[0]]
      ? sources[entry[0]] + "#L" + entry[1]
      : null;
  });
  return {
    ...g,
    steps,
    version: 2,
    status: "Documented by the project",
    tested: false,
    sources,
    examples,
  };
}
