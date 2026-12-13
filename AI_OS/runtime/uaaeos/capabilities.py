from .core import Problem

EFFORTS = {"low", "medium", "high", "xhigh", "max", "ultra"}


def observe(store, observation, expected=0):
    fields = ("exact_id", "provider_interface", "scope", "observed_at", "source_ref", "source_hash")
    if any(not observation.get(field) for field in fields):
        raise Problem("observation_contract", "Record exact identity, interface, scope and source provenance.")
    if observation["scope"] not in {"parent", "child", "new_cli_session"}:
        raise Problem("observation_scope", "Specify the control scope of the model.")
    if not set(observation.get("efforts", [])) <= EFFORTS:
        raise Problem("unsupported_effort", "Use exact advertised reasoning values.")
    for field in ("context_limit", "output_limit", "price", "confirmation_method", "authorization_ref"):
        observation.setdefault(field, None)
    return store.put(None, {
        "id": observation.get("id"), "kind": "capability", "state": "assumption",
        "author": observation.get("observer", "host observer"), "sources": [observation["source_ref"]],
        "observed_at": observation["observed_at"],
        "freshness": {"expires_at": observation.get("expires_at")}, "observation": observation,
    }, expected)


def plan_route(request, observations):
    task = request.get("task_id")
    model = request.get("model")
    preferred = request.get("effort")
    scope = request.get("control_scope", "parent")
    budget = request.get("budget", {})
    fallback = "inherit" if request.get("fallback_allowed", True) else "blocked"
    candidate = None
    result = {
        "task_id": task, "requirements": request.get("requirements", []),
        "requested_model": model, "requested_effort": preferred, "control_scope": scope,
        "authorization_ref": request.get("authorization_ref"), "budget": budget,
        "fallback_order": [fallback], "actual_model": None, "actual_effort": None,
        "confirmation_evidence_ids": [], "candidate_observation_ids": [],
        "price": None, "context_limit": None,
    }
    if request.get("deterministic") and not model and not preferred:
        return dict(result, selection="script", rationale="Deterministic operation.")
    if request.get("strategy") == "measured_cost" and not model:
        return measured_route(request, observations, result)
    if not (model or preferred):
        if request.get("risk") == "high" or request.get("ambiguity") == "high":
            return dict(result, selection="inherit", rationale="Use the current host and retain high-impact review gates.",
                        recommended_effort="high")
        return dict(result, selection="inherit", rationale="Use the current host configuration.")
    if scope != "child":
        return dict(result, selection=fallback, rationale="The current parent has no override interface.")
    if not request.get("delegation_authorized") or not request.get("override_authorized") or not request.get("authorization_ref"):
        return dict(result, selection=fallback, rationale="The host requires scoped delegation and explicit override authorization.")
    if request.get("quota_exhausted"):
        return dict(result, selection=fallback, rationale="The supplied host observation reports quota exhaustion.")
    if request.get("escalation_count", 0) > 1 or (
        preferred in {"high", "xhigh", "max", "ultra"} and not request.get("escalation_reason")
    ):
        return dict(result, selection=fallback, rationale="A higher reasoning choice needs a bounded acceptance rationale.")
    for record in observations:
        obs = record["observation"]
        names = {obs["exact_id"], *obs.get("approved_aliases", [])}
        if model not in names or not record["fresh"] or obs["scope"] != scope or not obs.get("advertised"):
            continue
        if obs.get("health") in {"degraded", "obsolete"} or (
            preferred and preferred not in obs.get("efforts", [])
        ):
            continue
        if not set(request.get("modalities", [])) <= set(obs.get("modalities", [])):
            continue
        if not set(request.get("tools", [])) <= set(obs.get("tools", [])):
            continue
        if request.get("input_tokens") and (obs.get("context_limit") or 0) < request["input_tokens"]:
            continue
        candidate = record
        break
    if candidate is None:
        return dict(result, selection=fallback, rationale="No fresh eligible observation matches the exact request.")
    obs = candidate["observation"]
    return dict(result, selection="propose_child_override", selected_model=obs["exact_id"],
                rationale="A fresh observation matches the authorized proposal.",
                candidate_observation_ids=[candidate["id"]], price=obs.get("price"),
                context_limit=obs.get("context_limit"))


def measured_route(request, observations, result):
    fallback = result["fallback_order"][0]
    if (request.get("control_scope") != "child" or not request.get("delegation_authorized")
            or not request.get("override_authorized") or not request.get("authorization_ref")):
        return dict(result, selection=fallback, rationale="A verified authorized child interface is required.",
                    recommended_effort="low" if request.get("category") in {"tests", "formatting", "documentation"} else "medium")
    if request.get("quota_exhausted") or request.get("escalation_count", 0) > 1:
        return dict(result, selection=fallback, rationale="Quota or bounded escalation prevents another child proposal.")
    candidates = []
    for record in observations:
        obs = record["observation"]
        if (not record["fresh"] or not obs.get("advertised") or obs["scope"] != "child"
                or obs.get("health") in {"degraded", "obsolete"}):
            continue
        if (not set(request.get("tools", [])) <= set(obs.get("tools", []))
                or not set(request.get("modalities", [])) <= set(obs.get("modalities", []))
                or request.get("input_tokens", 0) > (obs.get("context_limit") or 0)):
            continue
        samples = [sample for sample in request.get("performance_samples", [])
                   if sample["telemetry"].get("actual_model") == obs["exact_id"]
                   and sample.get("category") == request.get("category")
                   and sample["telemetry"].get("provider_receipt_ref")]
        for effort in obs.get("efforts", []):
            if request.get("effort") and effort != request["effort"]:
                continue
            group = [sample for sample in samples if sample["telemetry"].get("actual_effort") == effort]
            passing = [sample for sample in group if sample.get("accepted")]
            currencies = {sample["telemetry"].get("currency") for sample in group}
            if (len(passing) < 3 or len(passing) / max(1, len(group)) < .8 or len(currencies) != 1
                    or None in currencies or any(sample["telemetry"].get("provider_cost") is None for sample in group)):
                continue
            if effort not in {"low", "medium"} and not request.get("escalation_reason"):
                continue
            candidates.append((sum(sample["telemetry"]["provider_cost"] for sample in group) / len(passing),
                               obs["exact_id"], effort, next(iter(currencies)), record["id"]))
    if not candidates or len({item[3] for item in candidates}) != 1:
        return dict(result, selection=fallback, rationale="Comparable accepted-work cost measurements are insufficient.")
    cost, model, effort, currency, observation = min(candidates)
    return dict(result, selection="propose_child_override", selected_model=model, selected_effort=effort, recommended_effort=effort,
                accepted_delivery_cost=cost, currency=currency, candidate_observation_ids=[observation],
                rationale="Lowest observed total cost per accepted task in the matching measured category.",
                confirmation="unconfirmed")


def reconcile_route(plan, receipt):
    if not receipt.get("evidence_id") or receipt.get("scope") != plan["control_scope"]:
        return dict(plan, confirmation="unconfirmed")
    actual_model, actual_effort = receipt.get("actual_model"), receipt.get("actual_effort")
    expected_model = plan.get("selected_model", plan.get("requested_model"))
    requested_effort = plan.get("selected_effort") or plan["requested_effort"]
    mismatch = (expected_model and actual_model and expected_model != actual_model) or (
        requested_effort and actual_effort and requested_effort != actual_effort
    )
    known = actual_model and (actual_effort or not requested_effort)
    return dict(plan, actual_model=actual_model, actual_effort=actual_effort,
                confirmation="discrepancy" if mismatch else "confirmed" if known else "unconfirmed",
                confirmation_evidence_ids=[receipt["evidence_id"]])
