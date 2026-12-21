@security @access
Feature: Account and submission privacy
  Scenario: Anonymous visitors cannot read account information
    Then private account routes require sign-in
    And the API restricts credentialed cross-origin access

  Scenario Outline: A session stops working
    Given an authenticated package author
    When the author session is <state>
    Then the cookie cannot read the author's profile

    Examples:
      | state      |
      | expired    |
      | malformed  |
      | signed out |

  Scenario Outline: An existing session cannot bypass submission restrictions
    Given an authenticated package author
    When the author's account becomes <state>
    Then a new upload is refused with <status> without creating a submission

    Examples:
      | state      | status |
      | banned     | 409    |
      | unverified | 403    |

  Scenario: A submission is private to its author and reviewers
    Given an author with a private submission awaiting review
    Then the author can see download links without internal diagnostics or shared caching
    And another author cannot see the submission even when filtering by owner

  Scenario: Only the author can cancel a submission
    Given an author with a private submission awaiting review
    When other users and reviewers try to cancel it
    Then only the owner's cancellation succeeds

  Scenario: Guests and regular authors cannot moderate packages
    Given an author with a private submission awaiting review
    When guests and the author attempt moderation
    Then the submission is still awaiting review and no notification was sent

  Scenario Outline: Review access follows current privileges
    Given an author with a private submission awaiting review
    When a <role> who can read it is demoted
    Then the former reviewer can no longer read or reject it

    Examples:
      | role      |
      | moderator |
      | admin     |

  Scenario: Anonymous rate limiting respects the network peer
    When a public client reaches the request limit
    Then untrusted proxy headers cannot reset that client's allowance
