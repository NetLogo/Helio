# Package Publishing Guide

## Package metadata

Package metadata helps other NetLogo users find your package, identify a release, and see who created it. You provide these details when you submit your package.

#### Name and display name

Your **package name** is the name people use to import your package in NetLogo. It also appears in the URL of your package page. Choose a short, descriptive name that reflects what your package does.

For example, users import CSV Tools as `csv-tools` and can then call `csv-tools:csv-header`.

For a new package, choose an available name that follows these rules.

- Use up to 64 characters. You can use lowercase letters (`a` to `z`), digits, hyphens (`-`), and underscores (`_`).
- Start with a letter and end with a letter or digit.
- Do not use consecutive hyphens or underscores, including mixed pairs (`--`, `__`, `-_`, or `_-`).
- The names `availability`, `false`, `netlogo`, `nlpm`, `no`, `null`, `off`, `on`, `search`, `true`, and `yes` are reserved.

Your **display name** is the name you want people to read. It can include spaces, uppercase letters, and punctuation, up to 120 characters.

| Package name | Display name |
| --- | --- |
| `csv-tools` | CSV Tools |
| `network_analysis` | Network Analysis |
| `gis-utils` | GIS Utilities |

#### Versioning

We recommend [semantic versioning](https://semver.org/) to help users decide whether they need to update their models when they install a new release. For your first stable release, start with `1.0.0`.

![In version 1.2.3, 1 is the major version, 2 is the minor version, and 3 is the patch number.](/guides/semantic-versioning.png)

If the current version of CSV Tools is `1.2.3`, choose the next version based on what changed.

| Release | Next version | Example |
| --- | --- | --- |
| Major | `2.0.0` | You rename a procedure, so models that use the old name need to change. |
| Minor | `1.3.0` | You add a procedure for reading CSV headers. Existing models still work. |
| Patch | `1.2.4` | You fix a bug in how the package reads quoted fields. Existing models can use the same procedure calls. |

If you enter a two-part version such as `1.2`, the submission form adds a zero for the patch number and uses `1.2.0`.

#### Contributors

The NetLogo Package Manager automatically lists you as the author. Use the **Contributors** field to credit others who helped develop your package.

Enter each name separately and press Enter or Tab to add it. You can list up to 32 contributors.

#### Homepage

Use the optional **Homepage** field to link to your package's website, documentation, or public source code repository. Enter the full URL, including `https://` or `http://`.

## Writing a description

Your short description helps people decide whether to open your package page. Your long description helps them decide whether the package fits their model and shows them how to get started.

#### Short description

The short description appears in package listings, search results, and at the top of your package page. You have up to **280 characters**.

Aim for one sentence. Start with an action verb, name the task, and use terms familiar to NetLogo users. Skip the package name, version, and author because people can already see those details in the listing.

| Avoid | Prefer |
| --- | --- |
| A useful package for CSV files. | Read and write CSV files directly from your NetLogo models. |
| A collection of network utilities. | Calculate centrality, identify communities, and measure distances between turtles in a network. |
| An advanced and powerful statistics toolkit. | Calculate confidence intervals and test for differences between simulation runs. |

#### Long description and Markdown

The long description appears on your package page. It supports Markdown and can contain up to **20,000 characters**.

Start with a problem your package solves. Then walk the reader through one example they can try in their own model. Include any setup steps, sample data, and expected output.

| Section | Questions to consider |
| --- | --- |
| Overview | *What can someone do with your package?* |
| Requirements | *Which NetLogo versions, extensions, or other packages do they need?* |
| Usage | *How should they set up their model and call your procedures?* |
| Example | *What files or data should they prepare before running this code? What result should they see?* |
| Limitations | *What should users watch out for?* |
| References | *Where can readers learn more? How should they cite your work?* |

##### Formatting your description

Use headings to help readers find what they need. Put procedure names in backticks and longer examples in fenced code blocks to preserve indentation.

| Formatting | Markdown |
| --- | --- |
| Heading | `## Overview` |
| Bold | `**Important**` |
| Italic | `*Optional*` |
| Inline code | `` `setup` `` |
| List item | `- First item` |
| Link | `[Documentation](https://example.com)` |

For more examples, see the [Markdown Guide's basic syntax reference](https://www.markdownguide.org/basic-syntax/).

##### Description template

Use this example for the fictional CSV Tools package as a starting point. Select **Markdown** to edit it, then **Copy Markdown** to paste your version into the **Long description** field.

````markdown
## Overview

CSV Tools reads and writes CSV files. Use it to load starting populations from a spreadsheet or save the results of a simulation for analysis.

## Usage

After importing the `csv-tools` module, use `csv-tools:csv-header` to check the column names before loading a file. Use `csv-tools:csv-read-rows` to read the whole file as a list of lists.

## Example

Save the following text as `population.csv` in the same folder as your model.

```csv
species,population
sheep,100
wolves,50
```

Run this command in the Command Center.

```netlogo
show csv-tools:csv-header "population.csv"
```

You should see the two column names in order, `["species" "population"]`.

## Limitations

CSV Tools handles commas inside quoted fields. Each record must fit on one line.
````

> **Tip**
>
> Try your example in a fresh NetLogo model before publishing. If you need to add a file, import a module, or define a variable to make it work, include that step in your instructions.

## Choosing a license

A software license tells others how they may use, modify, and distribute your package. If you want other NetLogo users to freely use and build upon your work, we encourage you to choose an open source license.

Publishing your package publicly does not automatically grant others permission to reuse your code. [Without a license](https://choosealicense.com/no-permission/), standard copyright laws apply.

The NetLogo Package Manager requires you to specify a license when submitting a package. MIT is selected by default for new packages. If your package already has a license, make sure you select the corresponding license when submitting it.

If you are unsure which license to choose, [Choose a License](https://choosealicense.com/) provides a helpful starting point.

#### Common licenses

The following licenses are commonly used in open source software.

| License | Description |
| --- | --- |
| [MIT](https://spdx.org/licenses/MIT.html) | A short, permissive license that allows others to use, modify, and distribute your work, including commercially, provided they retain the copyright and license notices. |
| [Apache 2.0](https://spdx.org/licenses/Apache-2.0.html) | A permissive license that includes an explicit patent license from contributors and requires people who distribute modified files to mark them as changed. |
| [GNU GPL 3.0](https://spdx.org/licenses/GPL-3.0.html) | People who share a modified version must license it under the GPL. If they distribute a compiled version, they must also make the corresponding source code available. |
| [BSD 3-Clause](https://spdx.org/licenses/BSD-3-Clause.html) | A permissive license similar to MIT that also restricts the use of copyright holders' and contributors' names for endorsement. |
| [CC0 1.0](https://spdx.org/licenses/CC0-1.0.html) | A public domain dedication that allows others to use your work without attribution by waiving copyright and related rights to the extent permitted by law. |

#### Other licenses

You can find standardized license identifiers and full license texts on the [SPDX License List](https://spdx.org/licenses/).

You can search for a license by name or identifier in the submission form. If your license is not listed, you can enter its identifier manually.

#### Including a license in your package

We recommend including the full text of your license in a file named `LICENSE` or `LICENSE.txt` at the root of your package directory.

You may also include a short statement in your package description indicating which license applies to your work.

> **Note**
>
> If your package includes code written by others, make sure you comply with the terms of their licenses. If you developed your package as part of your work at a university or other institution, check whether your institution has specific licensing requirements.

#### Disclaimer

This guide provides general information about software licensing and does not constitute legal advice. If you have questions about the appropriate license for your package, consult a qualified legal professional.

## Preparing your bundle

A package bundle is a ZIP file containing your NetLogo modules and any supporting files they need.

#### Bundle layout

Your bundle must contain a configuration file named `package.yaml` at the root of the archive and at least one NetLogo module (`.nlm`).

Here is one way to organize a package named `csv-tools`.

![The root of csv-tools-1.0.0.zip contains package.yaml, a NetLogo module named csv-tools.nlm, LICENSE, and README.md.](/guides/bundle-layout.png)

| File | Required | Purpose |
| --- | --- | --- |
| `package.yaml` | Yes | Declares dependencies on other NetLogo packages. |
| `*.nlm` | Yes | Contains the NetLogo procedures your package provides. |
| `LICENSE` | Recommended | Includes the full text of your license. |
| `README.md` | Optional | Provides documentation and usage examples. |

To create the ZIP file, open your package folder, select its contents, and compress them together.

> **Check the ZIP before uploading**
>
> Open the ZIP file. You should see `package.yaml` immediately. If you have to open a folder to find it, the verifier will report that the configuration file is missing.

The combined size of the uncompressed files must not exceed 10 MB. Your bundle must contain no symbolic links, and your modules must pass NetLogo's syntax checks.

#### Configuration file

Create a `package.yaml` file even if your package has no dependencies. If your modules use other NetLogo packages, list those dependencies in `package.yaml` so NetLogo can determine which versions to use.

#### Example package

In the example above, `csv-tools.nlm` contains the procedures that other models can use. The `README.md` file is a good place to show how to call those procedures from a model.

## Submission and review

You can track your package under **My submissions**.

1. **Package submitted**\
   We will email you to confirm that we received your submission.

2. **Automated verification**\
   We check your bundle for syntax errors, missing files, and unresolved dependencies.

3. **Moderator review**\
   A moderator reviews your package and its description.

4. **Publication**\
   As soon as a moderator approves your package, we publish it and email you a confirmation.

#### What if my submission is rejected?

If your package fails automated verification or a moderator rejects your submission, we will email you the reason. You can also find it on your submission page.

Select **Submit a corrected version** to make changes and upload a new bundle. You can reuse the same version number.

#### Publishing updates

Open your package page and select **Submit a new version**. We will fill in the form using details from your latest published version. Review those details, enter a new version number, and upload your updated bundle.

Each update goes through the same checks and moderator review.
