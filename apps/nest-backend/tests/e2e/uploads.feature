@security @uploads
Feature: Package upload safeguards
  Background:
    Given a verified package uploader

  Scenario Outline: Invalid uploads never create a submission
    When the author uploads with <problem>
    Then the upload returns <status> and leaves no submission

    Examples:
      | problem                          | status |
      | a missing Turnstile token        | 403    |
      | an invalid Turnstile token       | 403    |
      | text presented as a ZIP archive  | 400    |
      | a ZIP larger than 10 MiB         | 413    |

  Scenario: Submission decisions belong to the registry
    When the uploader includes forged authorship, approval and verification fields
    Then the upload returns 400 and leaves no submission

  Scenario: A malware finding blocks publication
    When the scanner rejects an uploaded bundle
    Then a moderator cannot publish the unverified package

  @integrity
  Scenario: A scanner outage blocks publication
    When the malware scanner disconnects without a verdict
    Then a moderator cannot publish the unverified package
