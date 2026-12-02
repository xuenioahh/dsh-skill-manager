# Recorded demo transcript

The video uses real browser and command output with locally synthesized English narration. The controlled update chapter replays a marked copy of the Skills.sh snapshot in an isolated DSH profile.

## 0:00 Repository and installation

This is Skill Manager for DeepSeek Harness. It lets the owner of a local Harness session search the Skills directory, install a skill, see what is installed, and maintain it from Settings. The recording shows a clean profile. Its skill directory starts empty. All model features stay idle and the demonstration needs no API key.

## 0:24 Install from GitHub

Here I install the public GitHub repository using the standard Harness plugin command. The package manager downloads the plugin into the selected web profile. The profile records the bundle, and the browser loads the Settings section declared by its client entry. The output is from this installation.

## 0:46 Native Settings

The server is running the official web profile on the local machine. I open the account menu and Settings, then select the separate Skill Manager section. You can see that this view sits alongside the built-in Harness settings.

## 1:02 Live discovery

I search for testing. The Host requests the directory on skills dot sh. Each result shows its name, repository, installation count, description, and directory link. The descriptions load when their page is visible. For the demonstration I use the web application testing skill published under the Anthropic skills repository.

## 1:27 Install skill

I choose Install. The Host downloads the actual skill snapshot, validates its files and places them under the DSH skill root. The downloaded scripts are stored as data. The manager also retains the source and a content hash for later checks.

## 1:46 Native discovery

Now I refresh the Harness page and open its slash menu. The skill appears beside the built-in entries. This checks discovery through the native session catalog. The confirmation comes from Harness itself, independently of the plugin’s installed list.

## 2:04 Persistent local record

I restart the isolated Harness server with the same profile and return to Settings. The installed skill should still have its source and recorded hash. Restarting also checks that the manager can reconstruct its local list from disk.

## 2:21 Check for updates

I ask the manager to check for updates. It compares the installed hash with a newly downloaded snapshot. The current status comes from the real directory during this recording. An unchanged remote version is displayed as up to date. The controlled automated test later exercises a changed version.

## 2:43 Controlled update

The live check showed the directory status. To verify an actual replacement, I now use a controlled local copy of the downloaded snapshot with a marked revision. I cancel the first update, then accept the second, and check that the local content hash changes. This revision is part of the test setup.

## 3:05 Uninstall confirmation

I first cancel the native uninstall confirmation. The local skill is still present. I then repeat the operation and confirm. The manager removes the selected skill, refreshes the local list, and leaves other files alone.

## 3:22 Verify removal

I refresh the native menu once more. The bundled Harness documentation skill remains available. The user-installed web application testing skill is gone. This finishes the same sequence an ordinary user would follow.

## 3:39 Build and types

The following commands run against a fresh checkout of the published source. The build checks the plugin package, and the type checker checks the project using its declared types and configuration.

## 3:53 Automated verification

Finally I run the automated tests. Filesystem operations use isolated test directories. The suite exercises installation, update and uninstall, including changed content, failure recovery, cancellation and boundary checks. The result on screen is the actual test command from this checkout.
