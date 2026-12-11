const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { resolve } = require("path");
const { render, cleanup } = require("./helpers/render");

const DEFAULT_DATA = resolve(__dirname, "./data/default.json");
const CUSTOM_DATA = resolve(__dirname, "./data/custom.json");

const renderDefault = (...extraArgs) =>
  render(["--submit-focused", "--json-data-path", DEFAULT_DATA, ...extraArgs]);

const renderCustomConfig = () =>
  render([
    "--submit-focused",
    "--config",
    "playwright.dev.config.js",
    "--json-data-path",
    CUSTOM_DATA,
  ]);

async function expectFilterPrompt({ findByText }) {
  await findByText("Choose to filter by specs, specific test titles or tags");
  await findByText("Specs");
  await findByText("Test titles");
  await findByText("Tags");
}

afterEach(cleanup);

describe("basic input prompt flows", () => {
  it("handles spec select", async () => {
    const cli = renderDefault();
    await expectFilterPrompt(cli);

    await cli.keyboard("[Enter]");

    await cli.findByText("Select specs to run");
    await cli.findByText("firstDir/another.spec.js");
    await cli.findByText("secondDir/example.spec.js");

    await cli.keyboard("[Enter]");

    await cli.findByText("Arguments:");
  });

  it("handles test title select", async () => {
    const cli = renderDefault();
    await expectFilterPrompt(cli);

    await cli.keyboard("[ArrowDown]");
    await cli.keyboard("[Enter]");

    await cli.findByText("Select tests to run");
    await cli.findByText("firstDir/another.spec.js › New tests @new");

    await cli.keyboard("[Enter]");
    await cli.findByText("Arguments");
  });

  it("handles tag select", async () => {
    const cli = renderDefault();
    await expectFilterPrompt(cli);

    await cli.keyboard("[ArrowDown]");
    await cli.keyboard("[ArrowDown]");
    await cli.keyboard("[Enter]");

    await cli.findByText("Select tags to run");
    await cli.findByText("deeply-nested");

    await cli.keyboard("[Enter]");
    await cli.findByText("Arguments:");
  });

  it("--spec flag starts at spec selection", async () => {
    const cli = renderDefault("--specs");

    await cli.findByText("Select specs to run");
    await cli.findByText("firstDir/another.spec.js");
  });

  it("--titles flag starts at test title selection", async () => {
    const cli = renderDefault("--titles");

    await cli.findByText("Select tests to run");
    await cli.findByText("firstDir/another.spec.js › New tests @new");
  });

  it("--tags flag starts at tag selection", async () => {
    const cli = renderDefault("--tags");

    await cli.findByText("Select tags to run");
    await cli.findByText("deeply-nested");
  });
});

describe("handles prompt searching", () => {
  it("handles searching", async () => {
    const cli = renderDefault();
    await expectFilterPrompt(cli);

    await cli.keyboard("[Enter]");

    await cli.findByText("Select specs to run");
    await cli.findByText("firstDir/another.spec.js");
    await cli.findByText("secondDir/example.spec.js");

    await cli.keyboard("firstDir[Enter]", { delay: 300 });

    await cli.findByText("firstDir/another.spec.js");
    await cli.findByText("Arguments:");
  });
});

describe("accepts custom config", () => {
  it("specs: passing --config reads testDir", async () => {
    const cli = renderCustomConfig();
    await expectFilterPrompt(cli);

    await cli.keyboard("[Enter]");

    await cli.findByText("Select specs to run");
    await cli.findByText("example.spec.js");
    assert.equal(cli.queryByText("another.spec.js"), false);

    await cli.keyboard("[Enter]");

    await cli.findByText("Arguments:");
  });

  it("titles: passing --config reads testDir", async () => {
    const cli = renderCustomConfig();
    await expectFilterPrompt(cli);

    await cli.keyboard("[ArrowDown]");
    await cli.keyboard("[Enter]");

    await cli.findByText("Select tests to run");
    await cli.findByText("example.spec.js › outside test");
    assert.equal(cli.queryByText("another.spec.js"), false);

    await cli.keyboard("[Enter]");

    await cli.findByText("Arguments:");
  });

  it("tags: passing --config reads testDir", async () => {
    const cli = renderCustomConfig();
    await expectFilterPrompt(cli);

    await cli.keyboard("[ArrowDown]");
    await cli.keyboard("[ArrowDown]");
    await cli.keyboard("[Enter]");

    await cli.findByText("Select tags to run");
    await cli.findByText("nested");
    assert.equal(cli.queryByText("deeply-nested"), false);

    await cli.keyboard("[Enter]");

    await cli.findByText("Arguments:");
  });
});
