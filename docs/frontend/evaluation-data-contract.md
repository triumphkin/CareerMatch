# Public evaluation data

The exporter reads the saved evaluation summary and its matching scenario dataset. It emits a validated `snapshot` using the frozen EvaluationSnapshot contract, together with a `details` object containing coverage, review counts, known subtotals and limited development examples. The source timestamp is retained so repeated exports are deterministic.

The source file hash identifies the recorded session. Dataset hashes identify the runner's canonical dataset and execution dataset, while the additional dataset file hash identifies the exact local file. The recorded source does not identify its complete evaluation configuration, so the configuration hash remains null and the data describes one session only.

A null metric has a missing reason. Known token and cost subtotals do not establish a complete total or mean. Final cases and additional memory phases are counted separately. Review coverage refers to recorded outputs and pending review remains pending. Held-out answers, raw résumés, prompts, arbitrary diagnostics and local paths are excluded.

Run `uv run python scripts/export_web_evaluation.py` to regenerate. Run the same command with `--check` to verify the artifact without writing it. Missing, incompatible, mixed or mock sources cause an error.

Development examples include the first six development scenarios in dataset order for all three variants. Each contains validated hard constraints, an exclusion-keyword count, variant-specific expected statuses and relevant/review job IDs, and observed shortlist/review/rejection job IDs. Observed outcomes are null when a run was never recorded. Gold and claim review flags remain separate. Listing prose and held-out scenario answers are excluded.

The failure case includes only allowlisted error categories and API status codes, integer HTTP status codes, and usage availability. The recorded accounting stop and safe provider diagnostics describe the saved failure. The application repair explanation concerns diagnostic preservation. Provider availability requires independent verification.
