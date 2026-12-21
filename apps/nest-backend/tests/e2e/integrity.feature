@integrity @publication
Feature: Review and publication integrity
  Background:
    Given a package submitter and a reviewing moderator

  Scenario: A verifier rejection explains how to fix the bundle
    When the verifier rejects the submission with author guidance
    Then the submitter sees the verifier guidance
    And the submission cannot be approved or discovered

  @security
  Scenario Outline: Infrastructure failures are private
    When package verification ends in <failure>
    Then the author sees an error without internal diagnostics
    And the submission cannot be approved or discovered

    Examples:
      | failure    |
      | HTTP 500   |
      | a timeout  |

  Scenario: Withdrawal takes precedence over a late verifier reply
    When the author withdraws during verification and resubmits
    Then only the replacement is eligible for moderation

  @security
  Scenario: Submission files stay private throughout review and rejection
    Given an unpublished submission ready for review
    Then the author can download the ZIP with a temporary link
    And the files are unavailable to anonymous visitors
    When the moderator rejects the submission
    Then the files are unavailable to anonymous visitors

  Scenario: Rejection allows a corrected version to be reviewed again
    Given an unpublished submission ready for review
    When the moderator rejects it and the author corrects the description
    Then the corrected submission is ready for a new decision

  Scenario: Two simultaneous approvals have one effect
    Given an unpublished submission ready for review
    When two moderators approve the same submission concurrently
    Then exactly one decision succeeds and the author receives one approval email
    And the public package contains the original ZIP and verified lockfile

  Scenario: An approved update preserves existing releases
    Given an unpublished submission ready for review
    When the moderator approves the release and then its update
    And the original publication job is delivered again
    Then both releases are listed with the newer one first
    And the original version and ownership cannot be overwritten

  Scenario: A missing lockfile delays publication until recovery
    Given an unpublished submission ready for review
    When a moderator approves while the verified lockfile is unavailable
    Then the package stays out of discovery and dependency resolution
    When the lockfile is restored and publication retried
    Then the public package contains the original ZIP and verified lockfile

  @security
  Scenario: Two authors compete for a new package name
    Given an unpublished submission ready for review
    And another author has a competing submission under the same name
    When both submissions are approved simultaneously
    Then exactly one author owns the name and only their version is published
