@security @recovery
Feature: Password recovery
  Background:
    Given an author has requested a password reset

  Scenario: A reset link changes the password only once
    When the author follows the emailed link and chooses a new password
    Then the same token cannot change the password again
    And only the new password signs the author in

  Scenario: Reset responses keep account membership private
    When someone requests a reset for an unregistered email address
    Then the response matches the registered author's response
    And only the registered author receives a reset email
