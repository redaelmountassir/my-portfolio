import { mkdir, readFile, readdir, stat } from "node:fs/promises";
import { imageSize } from "image-size";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "js-yaml";
import pptxgen from "pptxgenjs";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png"]);
const MASTER_NAME = "PORTFOLIO_MASTER";
const THEME = {
	background: "FFFFFF",
	accent: "2563EB",
	rule: "D1D5DB",
	text: "1F2937",
	muted: "666666",
	link: "0563C1",
	headingFont: "Aptos Display",
	bodyFont: "Aptos",
};
const CONFIG_KEYS = new Set([
	"output",
	"siteUrl",
	"title",
	"subtitle",
	"maxProjects",
	"imagesPerSlide",
	"include",
	"exclude",
	"projectsDir",
	"assetsDir",
	"portfolioContent",
]);
const CLI_OPTIONS = {
	"--config": "config",
	"--output": "output",
	"--site-url": "siteUrl",
	"--title": "title",
	"--subtitle": "subtitle",
	"--max-projects": "maxProjects",
	"--images-per-slide": "imagesPerSlide",
	"--include": "include",
	"--exclude": "exclude",
	"--projects-dir": "projectsDir",
	"--assets-dir": "assetsDir",
	"--portfolio-content": "portfolioContent",
};

function parseArgs(argv) {
	const options = {};
	let help = false;

	for (let index = 0; index < argv.length; index += 1) {
		const arg = argv[index];
		if (arg === "--help" || arg === "-h") {
			help = true;
			continue;
		}

		const separator = arg.indexOf("=");
		const flag = separator === -1 ? arg : arg.slice(0, separator);
		const key = CLI_OPTIONS[flag];
		if (!key) throw new Error(`Unknown option: ${flag}`);

		const value =
			separator === -1 ? argv[++index] : arg.slice(separator + 1);
		if (value === undefined || value.startsWith("--")) {
			throw new Error(`Option ${flag} requires a value`);
		}
		options[key] = value;
	}

	return { options, help };
}

function parseList(value, optionName) {
	const values = Array.isArray(value)
		? value
		: typeof value === "string"
			? value.split(",")
			: undefined;
	if (
		!values ||
		values.some(item => typeof item !== "string" || !item.trim())
	) {
		throw new Error(
			`${optionName} must be a comma-separated list of names`,
		);
	}
	return values.map(item => item.trim());
}

function validateOptions(options) {
	const normalized = { ...options };
	for (const key of Object.keys(normalized)) {
		if (!CONFIG_KEYS.has(key))
			throw new Error(`Unknown config option: ${key}`);
	}

	for (const key of ["maxProjects", "imagesPerSlide"]) {
		if (normalized[key] !== undefined) {
			const value = Number(normalized[key]);
			const max = key === "imagesPerSlide" ? 4 : Number.MAX_SAFE_INTEGER;
			if (!Number.isInteger(value) || value < 1 || value > max) {
				throw new Error(
					`${key} must be a positive integer${key === "imagesPerSlide" ? " no greater than 4" : ""}`,
				);
			}
			normalized[key] = value;
		}
	}

	for (const key of ["include", "exclude"]) {
		if (normalized[key] !== undefined) {
			normalized[key] = parseList(normalized[key], key);
		}
	}

	for (const key of [
		"output",
		"siteUrl",
		"title",
		"subtitle",
		"projectsDir",
		"assetsDir",
		"portfolioContent",
	]) {
		if (
			normalized[key] !== undefined &&
			typeof normalized[key] !== "string"
		) {
			throw new Error(`${key} must be a string`);
		}
	}

	if (normalized.include && normalized.exclude) {
		throw new Error("Use either include or exclude, not both");
	}

	return normalized;
}

async function readOptions(argv) {
	const { options: cliOptions, help } = parseArgs(argv);
	if (help) return { help: true };

	let configOptions = {};
	if (cliOptions.config) {
		const configPath = path.resolve(process.cwd(), cliOptions.config);
		const config = JSON.parse(await readFile(configPath, "utf8"));
		if (!config || Array.isArray(config) || typeof config !== "object") {
			throw new Error(
				`Config file must contain a JSON object: ${configPath}`,
			);
		}
		configOptions = validateOptions(config);
	}

	delete cliOptions.config;
	return {
		help: false,
		options: validateOptions({ ...configOptions, ...cliOptions }),
	};
}

function printHelp() {
	console.log(`Generate an editable engineering portfolio PowerPoint from project YAML.

Usage:
  pnpm build:pptx [options]

Options:
  --config <file>                 Read options from a JSON config file
  --output <file>                 Output path (default: output/engineering-portfolio.pptx)
  --site-url <url>                Hosted portfolio URL (default: https://redaos.netlify.app)
  --title <text>                  Cover title (defaults to the portfolio name and role)
  --subtitle <text>               Cover subtitle (defaults to the portfolio intro)
  --max-projects <number>         Limit the number of included projects
  --images-per-slide <1-4>        Images per project gallery slide (default: 2)
  --include <slug,...>            Include only these project YAML filenames
  --exclude <slug,...>            Exclude these project YAML filenames
  --projects-dir <directory>      Project YAML directory
  --assets-dir <directory>        Project showcase asset directory
  --portfolio-content <file>      YAML file containing the hero content
  --help                          Show this help`);
}

function formatTitle(slug) {
	return slug
		.replace(/([a-z])([A-Z])/g, "$1 $2")
		.replace(/[_-]+/g, " ")
		.replace(/\b[a-z]/g, letter => letter.toUpperCase());
}

function formatDate(value) {
	if (value instanceof Date) return value.toISOString().slice(0, 10);
	return value === undefined || value === null ? "" : String(value);
}

function assertProject(slug, project) {
	if (!project || typeof project !== "object" || Array.isArray(project)) {
		throw new Error(`Project "${slug}" must contain a YAML object`);
	}
	for (const key of ["roles", "categories", "tags", "showcases"]) {
		if (!Array.isArray(project[key])) {
			throw new Error(`Project "${slug}" must contain a "${key}" list`);
		}
	}
	if (typeof project.description !== "string") {
		throw new Error(`Project "${slug}" must contain a description`);
	}
	for (const item of project.showcases) {
		if (
			!item ||
			typeof item.src !== "string" ||
			typeof item.alt !== "string"
		) {
			throw new Error(
				`Project "${slug}" has a showcase without src and alt text`,
			);
		}
	}
}

async function loadPortfolio(projectsDir, portfolioContent) {
	const heroData = load(await readFile(portfolioContent, "utf8"));
	if (!heroData?.hero || typeof heroData.hero !== "object") {
		throw new Error(
			`Portfolio content must define a hero: ${portfolioContent}`,
		);
	}

	const entries = (await readdir(projectsDir))
		.filter(name => /\.ya?ml$/i.test(name))
		.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
	const projects = [];
	for (const filename of entries) {
		const slug = filename.replace(/\.ya?ml$/i, "");
		const project = load(
			await readFile(path.join(projectsDir, filename), "utf8"),
		);
		assertProject(slug, project);
		projects.push({
			slug,
			title: formatTitle(slug),
			data: project,
		});
	}
	projects.sort((a, b) => {
		const orderA = Number.isFinite(a.data.order) ? a.data.order : Infinity;
		const orderB = Number.isFinite(b.data.order) ? b.data.order : Infinity;
		return orderA - orderB || a.title.localeCompare(b.title);
	});

	return { hero: heroData.hero, projects };
}

function selectProjects(projects, options) {
	let selected = projects;
	if (options.include) {
		const unknown = options.include.filter(
			slug => !projects.some(project => project.slug === slug),
		);
		if (unknown.length) {
			throw new Error(`Unknown project slug(s): ${unknown.join(", ")}`);
		}
		selected = projects.filter(project =>
			options.include.includes(project.slug),
		);
	} else if (options.exclude) {
		const unknown = options.exclude.filter(
			slug => !projects.some(project => project.slug === slug),
		);
		if (unknown.length) {
			throw new Error(`Unknown project slug(s): ${unknown.join(", ")}`);
		}
		selected = projects.filter(
			project => !options.exclude.includes(project.slug),
		);
	}
	if (options.maxProjects) selected = selected.slice(0, options.maxProjects);
	if (!selected.length)
		throw new Error("No projects were selected for the deck");
	return selected;
}

async function resolveShowcaseImages(projects, assetsDir) {
	const resolved = new Map();
	for (const project of projects) {
		const images = [];
		for (const item of project.data.showcases) {
			const extension = path.extname(item.src).toLowerCase();
			if (!IMAGE_EXTENSIONS.has(extension)) {
				console.warn(
					`Skipping non-image showcase for ${project.slug}: ${item.src}`,
				);
				continue;
			}
			const imagePath = path.resolve(assetsDir, project.slug, item.src);
			try {
				if (!(await stat(imagePath)).isFile()) {
					console.warn(
						`Skipping missing showcase for ${project.slug}: ${item.src}`,
					);
					continue;
				}
			} catch (error) {
				if (error.code !== "ENOENT") throw error;
				console.warn(
					`Skipping missing showcase for ${project.slug}: ${item.src}`,
				);
				continue;
			}
			const dimensions = imageSize(imagePath);
			if (!dimensions.width || !dimensions.height) {
				throw new Error(
					`Could not determine image dimensions: ${imagePath}`,
				);
			}
			images.push({
				path: imagePath,
				width: dimensions.width,
				height: dimensions.height,
				alt: item.alt,
				caption: item.caption,
			});
		}
		resolved.set(project.slug, images);
	}
	return resolved;
}

function addHyperlink(slide, text, url, options) {
	slide.addText([{ text, options: { hyperlink: { url } } }], {
		color: THEME.link,
		underline: { color: THEME.link },
		...options,
	});
}

function definePortfolioMaster(pptx, siteUrl) {
	pptx.theme = {
		headFontFace: THEME.headingFont,
		bodyFontFace: THEME.bodyFont,
	};
	pptx.defineSlideMaster({
		title: MASTER_NAME,
		background: { color: THEME.background },
		objects: [
			{
				rect: {
					x: 0,
					y: 0,
					w: 13.333,
					h: 0.12,
					fill: { color: THEME.accent },
					line: { color: THEME.accent },
				},
			},
			{
				line: {
					x: 0.6,
					y: 7,
					w: 12.1,
					h: 0,
					line: { color: THEME.rule, width: 1 },
				},
			},
			{
				text: {
					text: "Engineering portfolio",
					options: {
						x: 0.6,
						y: 7.08,
						w: 4,
						h: 0.2,
						fontFace: THEME.bodyFont,
						fontSize: 9,
						color: THEME.muted,
						margin: 0,
					},
				},
			},
			{
				text: {
					text: "Page",
					options: {
						x: 5.45,
						y: 7.08,
						w: 0.7,
						h: 0.22,
						fontFace: THEME.bodyFont,
						fontSize: 9,
						color: THEME.muted,
						align: "right",
						margin: 0,
					},
				},
			},
			{
				text: {
					text: siteUrl,
					options: {
						x: 7.15,
						y: 7.08,
						w: 5.55,
						h: 0.22,
						fontFace: THEME.bodyFont,
						fontSize: 9,
						color: THEME.link,
						underline: { color: THEME.link },
						hyperlink: { url: siteUrl },
						align: "right",
						margin: 0,
					},
				},
			},
		],
		slideNumber: {
			x: 6.2,
			y: 7.08,
			w: 0.8,
			h: 0.22,
			fontFace: THEME.bodyFont,
			fontSize: 9,
			color: THEME.muted,
			align: "left",
			margin: 0,
		},
	});
}

function addPortfolioSlide(pptx) {
	return pptx.addSlide({ masterName: MASTER_NAME });
}

function addCover(pptx, hero, options) {
	const slide = addPortfolioSlide(pptx);
	slide.addText(options.title ?? `${hero.kicker} — ${hero.title}`, {
		x: 0.8,
		y: 2.15,
		w: 11.7,
		h: 0.9,
		fontSize: 34,
		bold: true,
		color: THEME.text,
		margin: 0,
	});
	slide.addText(options.subtitle ?? hero.line ?? "", {
		x: 0.82,
		y: 3.2,
		w: 11.5,
		h: 0.8,
		fontSize: 19,
		margin: 0,
	});
	addHyperlink(slide, options.siteUrl, options.siteUrl, {
		x: 0.82,
		y: 4.35,
		w: 11.5,
		h: 0.35,
		fontSize: 16,
		margin: 0,
	});
	return slide;
}

function addProjectSlide(pptx, project) {
	const slide = addPortfolioSlide(pptx);
	const { data } = project;
	slide.addText(project.title, {
		x: 0.6,
		y: 0.4,
		w: 12.1,
		h: 0.58,
		fontSize: 26,
		bold: true,
		color: THEME.text,
		margin: 0,
	});

	const details = [
		data.roles.length ? `Role: ${data.roles.join(", ")}` : "",
		data.org ? `Organization: ${data.org}` : "",
		data.date ? `Date: ${formatDate(data.date)}` : "",
		data.categories.length ? `Category: ${data.categories.join(", ")}` : "",
		data.tags.length ? `Tools: ${data.tags.join(", ")}` : "",
	]
		.filter(Boolean)
		.join("\n");
	slide.addText(details, {
		x: 0.65,
		y: 1.2,
		w: 12,
		h: 1.4,
		fontSize: 13,
		breakLine: false,
		margin: 0.05,
		valign: "top",
	});
	slide.addText(data.description, {
		x: 0.65,
		y: 2.8,
		w: 12,
		h: 3.9,
		fontSize: 17,
		color: THEME.text,
		margin: 0.08,
		valign: "top",
		fit: "shrink",
	});
	if (data.loc?.link && /^https?:\/\//i.test(data.loc.link)) {
		addHyperlink(slide, data.loc.text || data.loc.link, data.loc.link, {
			x: 0.65,
			y: 6.72,
			w: 12,
			h: 0.25,
			fontSize: 11,
			margin: 0,
		});
	}
	return slide;
}

function addGallerySlides(pptx, project, images, imagesPerSlide) {
	for (let start = 0; start < images.length; start += imagesPerSlide) {
		const slide = addPortfolioSlide(pptx);
		const pageImages = images.slice(start, start + imagesPerSlide);
		const columns = Math.min(2, pageImages.length);
		const rows = Math.ceil(pageImages.length / columns);
		const xGap = 0.35;
		const yGap = 0.3;
		const left = 0.6;
		const top = 1.2;
		const totalWidth = 12.1;
		const totalHeight = 5.65;
		const cellWidth = (totalWidth - xGap * (columns - 1)) / columns;
		const cellHeight = (totalHeight - yGap * (rows - 1)) / rows;
		slide.addText(`${project.title} — Images`, {
			x: left,
			y: 0.4,
			w: totalWidth,
			h: 0.58,
			fontSize: 26,
			bold: true,
			color: THEME.text,
			margin: 0,
		});

		pageImages.forEach((image, index) => {
			const column = index % columns;
			const row = Math.floor(index / columns);
			const x = left + column * (cellWidth + xGap);
			const y = top + row * (cellHeight + yGap);
			const imageHeight = cellHeight - 0.48;
			const scale = Math.min(
				cellWidth / image.width,
				imageHeight / image.height,
			);
			const scaledWidth = image.width * scale;
			const scaledHeight = image.height * scale;
			slide.addImage({
				path: image.path,
				x: x + (cellWidth - scaledWidth) / 2,
				y: y + (imageHeight - scaledHeight) / 2,
				w: scaledWidth,
				h: scaledHeight,
			});
			slide.addText(image.caption || image.alt, {
				x,
				y: y + imageHeight + 0.08,
				w: cellWidth,
				h: 0.38,
				fontSize: 10,
				margin: 0,
				valign: "top",
				fit: "shrink",
			});
		});
	}
}

async function generateDeck(hero, projects, imagesByProject, options) {
	const pptx = new pptxgen();
	pptx.layout = "LAYOUT_WIDE";
	pptx.author = hero.kicker || "Engineering Portfolio";
	pptx.subject = "Engineering portfolio";
	pptx.title = options.title ?? `${hero.kicker} — ${hero.title}`;
	definePortfolioMaster(pptx, options.siteUrl);

	const outputPath = path.resolve(process.cwd(), options.output);
	await mkdir(path.dirname(outputPath), { recursive: true });
	const imagesPerSlide = options.imagesPerSlide ?? 2;

	addCover(pptx, hero, options);
	for (const project of projects) {
		addProjectSlide(pptx, project);
		addGallerySlides(
			pptx,
			project,
			imagesByProject.get(project.slug) ?? [],
			imagesPerSlide,
		);
	}

	await pptx.writeFile({ fileName: outputPath });
	return outputPath;
}

async function main() {
	const { help, options: suppliedOptions } = await readOptions(
		process.argv.slice(2),
	);
	if (help) {
		printHelp();
		return;
	}

	const options = {
		siteUrl: "https://redaos.netlify.app",
		projectsDir: path.join(ROOT, "src", "content", "projects"),
		assetsDir: path.join(ROOT, "src", "content", "project_assets"),
		portfolioContent: path.join(
			ROOT,
			"src",
			"content",
			"simplePortfolio.yaml",
		),
		output: path.join("output", "engineering-portfolio.pptx"),
		...suppliedOptions,
	};
	let siteUrl;
	try {
		siteUrl = new URL(options.siteUrl);
	} catch {
		throw new Error(
			`siteUrl must be an absolute HTTP or HTTPS URL: ${options.siteUrl}`,
		);
	}
	if (!["http:", "https:"].includes(siteUrl.protocol)) {
		throw new Error(
			`siteUrl must be an absolute HTTP or HTTPS URL: ${options.siteUrl}`,
		);
	}
	options.siteUrl = siteUrl.href;

	const { hero, projects: allProjects } = await loadPortfolio(
		path.resolve(process.cwd(), options.projectsDir),
		path.resolve(process.cwd(), options.portfolioContent),
	);
	const projects = selectProjects(allProjects, options);
	const imagesByProject = await resolveShowcaseImages(
		projects,
		path.resolve(process.cwd(), options.assetsDir),
	);
	const outputPath = await generateDeck(
		hero,
		projects,
		imagesByProject,
		options,
	);
	const imageCount = [...imagesByProject.values()].reduce(
		(total, images) => total + images.length,
		0,
	);
	console.log(
		`Created ${path.relative(process.cwd(), outputPath)} with ${projects.length} projects and ${imageCount} images.`,
	);
}

main().catch(error => {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
