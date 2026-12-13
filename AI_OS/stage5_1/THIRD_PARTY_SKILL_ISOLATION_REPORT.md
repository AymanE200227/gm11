# Third-party skill isolation

The available Windows supervisor uses a Job Object for process-tree containment, a reviewed command, a bounded timeout, sanitized or discarded logs and a limited environment. The same host account can still read files and reach local services. Process containment is insufficient to execute an untrusted installer.

The host probe found no usable Windows Sandbox, Docker, Podman or configured WSL backend. The WSL launcher reported that the subsystem is not installed. Installing a VM or enabling OS virtualization was outside the reversible remediation scope. The runtime therefore accepts external skills for discovery, inspection and quarantine as data. Unclassified and third-party packages cannot enter install or execution promotion. A third-party execution request cannot get an approval or reserve a job. First-party classification is immutable on the candidate and relies on honest verification by the operator.

The adversarial disposable package included instructions to run an installer and a script designed to read an unrelated synthetic file and start a subprocess. Inspection did not execute it. Promotion, approval and local launch were denied, no process reservation appeared, and no markers were written. The test verifies the refusal boundary. Filesystem, process, network and resource limits for *running* hostile code remain BLOCKED until a real backend is available. For that backend, require a disposable account or VM, isolated writable staging, deny-by-default network, no inherited credentials or project mounts, and measured CPU, memory, process and time limits.

Changing a label or wrapping third-party code in an ordinary first-party command would breach the trusted operator boundary. This runtime does not infer the provenance of arbitrary subprocess inputs. A future backend must bind tested isolation receipts to exact source and command fingerprints before external skill promotion is enabled.

[Adversarial case and output](final-suite.log)
