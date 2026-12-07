# What I learned moving our CI from Jenkins to GitHub Actions

Last spring our team retired a Jenkins server that had been running builds since 2017. It took six weeks, two rollbacks and one very long Friday. This post covers what went well, what broke, and what I would do differently.

## Why we moved

The Jenkins box was a single virtual machine with 41 plugins. Nobody remembered why half of them were installed, and upgrading any one of them risked breaking the others. Builds queued for twenty minutes on busy afternoons because we only had three agents. Our code already lived on GitHub, so running CI next to it meant one less login and one less server to patch.

## Mapping jobs to workflows

We had 23 Jenkins jobs. Most were simple: check out the code, install dependencies, run tests. Those became workflows in an afternoon. The hard ones were the five jobs that shared state through the Jenkins workspace, because a later stage expected files that an earlier stage left on disk. In Actions every job starts on a clean runner, so we had to pass those files explicitly with upload-artifact and download-artifact.

- Simple test jobs: 14, moved in two days
- Deploy jobs: 4, moved in a week
- Jobs with shared workspace state: 5, moved in three weeks

## Secrets and permissions

Jenkins stored credentials in its own vault, and every job could read every secret. We used the move to fix that. Each workflow now declares the permissions it needs, and deploy secrets live in protected environments that require a review before a production run.

## What broke

The first rollback came from caching. We cached the node_modules folder keyed on the lockfile, but one service installed a native module that was built for the wrong CPU on the new runners. Tests passed and the deploy crashed. The second rollback was simpler: a cron schedule written in Jenkins syntax ran at midnight UTC instead of midnight local time.

## Results

Median build time dropped from 14 minutes to 6. Queue time is now close to zero. We deleted the Jenkins server and its backups in August, which saved about 300 dollars a month.

## What I would do differently

Move the stateful jobs first, not last. They hid every assumption we had about the build machine, and finding those assumptions early would have saved us both rollbacks.
