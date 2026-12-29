## RedaOS

A portfolio site built to showcase my frontend abilities, resembling an early operating system. Originally built on a Flask backend (which still can be found on the main branch), but upgraded to Gatsby in order to allow for reactivity.

You can find it [here](https://redaos.netlify.app)

## Generate an engineering portfolio deck

Generate an editable PowerPoint from the portfolio hero and project YAML:

```sh
pnpm build:pptx
```

The deck is written to `output/engineering-portfolio.pptx`. Project text is
loaded from `src/content/projects/`, and local PNG/JPG/JPEG showcase images are
embedded in project gallery slides. Video showcases are skipped with a message.
The cover and every slide footer link to `https://redaos.netlify.app`.
Shared slide decoration lives in the `PORTFOLIO_MASTER` theme in the generator.
The footer uses PowerPoint's slide-number field, so numbering follows the
current slide order when slides are reordered or deleted.

Use CLI options to change the output, hosted URL, title, subtitle, project
selection, or number of images per gallery slide. Run
`pnpm build:pptx -- --help` for the full list. Options can also be stored
in a JSON file and passed with `--config`, for example:

```json
{
	"title": "Reda Elmountassir | Engineering Portfolio",
	"siteUrl": "https://redaos.netlify.app",
	"maxProjects": 5,
	"imagesPerSlide": 2
}
```
