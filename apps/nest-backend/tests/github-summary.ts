import { Formatter, Status } from '@cucumber/cucumber';

function formatRow(label: string, statuses: Array<(typeof Status)[keyof typeof Status]>) {
  const passed = statuses.filter((status) => status === Status.PASSED).length;
  const skipped = statuses.filter((status) => status === Status.SKIPPED).length;
  const failed = statuses.length - passed - skipped;
  return `| ${label} | ${passed} | ${failed} | ${skipped} | ${statuses.length} |`;
}

export default class GitHubSummary extends Formatter {
  override async finished() {
    const scenarios = this.eventDataCollector
      .getTestCaseAttempts()
      .filter((test) => !test.willBeRetried);
    const steps = scenarios.flatMap(({ testCase, stepResults }) =>
      testCase.testSteps
        .filter((step) => step.pickleStepId)
        .map((step) => stepResults[step.id]?.status ?? Status.SKIPPED),
    );
    const rows = ['security', 'integrity', 'contract'].map((tag) => {
      const matching = scenarios.filter(({ pickle }) =>
        pickle.tags.some(({ name }) => name === '@' + tag),
      );
      return formatRow(
        '@' + tag,
        matching.map((test) => test.worstTestStepResult.status),
      );
    });
    this.log(
      [
        '## Cucumber Test Report',
        '',
        '| Suite | Passed | Failed | Skipped | Total |',
        '| --- | ---: | ---: | ---: | ---: |',
        formatRow(
          'All scenarios',
          scenarios.map((test) => test.worstTestStepResult.status),
        ),
        ...rows,
        formatRow('All steps', steps),
        '',
        'Scenarios can have multiple tags. Each scenario counts once in the overall total.',
        '',
      ].join('\n'),
    );
    await super.finished();
  }
}
