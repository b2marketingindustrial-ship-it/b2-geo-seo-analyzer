-- CreateTable
CREATE TABLE "organizations" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "plan_key" VARCHAR(50) NOT NULL DEFAULT 'starter',
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "brand_settings" JSONB NOT NULL DEFAULT '{}',
    "data_region" VARCHAR(10) NOT NULL DEFAULT 'br',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "name" VARCHAR(255),
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "locale" VARCHAR(10) NOT NULL DEFAULT 'pt-BR',
    "timezone" VARCHAR(50) NOT NULL DEFAULT 'America/Sao_Paulo',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "last_login_at" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_members" (
    "organization_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" VARCHAR(20) NOT NULL DEFAULT 'viewer',
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "invited_by" UUID,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_members_pkey" PRIMARY KEY ("organization_id","user_id")
);

-- CreateTable
CREATE TABLE "projects" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "primary_domain" VARCHAR(500),
    "country_code" VARCHAR(5) NOT NULL DEFAULT 'BR',
    "language_code" VARCHAR(10) NOT NULL DEFAULT 'pt-BR',
    "timezone" VARCHAR(50) NOT NULL DEFAULT 'America/Sao_Paulo',
    "company_profile" JSONB NOT NULL DEFAULT '{}',
    "crawl_settings" JSONB NOT NULL DEFAULT '{}',
    "score_settings" JSONB NOT NULL DEFAULT '{}',
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_entities" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "type" VARCHAR(30) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "normalized_name" VARCHAR(255) NOT NULL,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "is_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "source" VARCHAR(20) NOT NULL DEFAULT 'manual',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_entities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "urls" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "normalized_url" VARCHAR(2048) NOT NULL,
    "url_hash" VARCHAR(64) NOT NULL,
    "first_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "page_type" VARCHAR(50),
    "importance" SMALLINT NOT NULL DEFAULT 3,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',

    CONSTRAINT "urls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analysis_runs" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "url_id" UUID,
    "type" VARCHAR(20) NOT NULL,
    "source" VARCHAR(20) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'queued',
    "requested_modules" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "completed_modules" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "ruleset_versions" JSONB NOT NULL DEFAULT '{}',
    "progress" SMALLINT NOT NULL DEFAULT 0,
    "coverage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "confidence" SMALLINT NOT NULL DEFAULT 0,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_by" UUID,
    "correlation_id" UUID,
    "error_summary" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analysis_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analysis_modules" (
    "id" UUID NOT NULL,
    "analysis_run_id" UUID NOT NULL,
    "module_key" VARCHAR(50) NOT NULL,
    "module_version" VARCHAR(20) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'queued',
    "coverage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "attempts" SMALLINT NOT NULL DEFAULT 0,
    "error_code" VARCHAR(50),
    "error_message" TEXT,
    "metrics" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "analysis_modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "page_snapshots" (
    "id" UUID NOT NULL,
    "analysis_run_id" UUID NOT NULL,
    "url_id" UUID,
    "capture_source" VARCHAR(30) NOT NULL,
    "final_url" VARCHAR(2048),
    "http_status" SMALLINT,
    "content_type" VARCHAR(100),
    "source_hash" VARCHAR(64),
    "rendered_hash" VARCHAR(64),
    "facts" JSONB NOT NULL DEFAULT '{}',
    "captured_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "page_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "findings" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "analysis_run_id" UUID NOT NULL,
    "url_id" UUID,
    "rule_key" VARCHAR(100) NOT NULL,
    "rule_version" VARCHAR(20) NOT NULL,
    "score_type" VARCHAR(20) NOT NULL,
    "category_key" VARCHAR(50) NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "severity" VARCHAR(10) NOT NULL,
    "title" VARCHAR(500) NOT NULL,
    "explanation" TEXT,
    "impact_text" TEXT,
    "remediation_text" TEXT,
    "acceptance_criteria" TEXT,
    "quality_ratio" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "points_available" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "points_earned" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "effort" SMALLINT NOT NULL DEFAULT 3,
    "priority" VARCHAR(3) NOT NULL DEFAULT 'P3',
    "cause_group" VARCHAR(100),
    "data" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "findings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidences" (
    "id" UUID NOT NULL,
    "finding_id" UUID NOT NULL,
    "type" VARCHAR(30) NOT NULL,
    "source" VARCHAR(30),
    "selector" TEXT,
    "excerpt" TEXT,
    "attribute_name" VARCHAR(100),
    "attribute_value" TEXT,
    "data" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scores" (
    "id" UUID NOT NULL,
    "analysis_run_id" UUID NOT NULL,
    "score_type" VARCHAR(20) NOT NULL,
    "ruleset_version" VARCHAR(20) NOT NULL,
    "score" SMALLINT NOT NULL DEFAULT 0,
    "coverage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "confidence" SMALLINT NOT NULL DEFAULT 0,
    "categories" JSONB NOT NULL DEFAULT '[]',
    "gates" JSONB NOT NULL DEFAULT '[]',
    "calculated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "action_plans" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "source_analysis_run_id" UUID,
    "name" VARCHAR(255),
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "generated_by" UUID,
    "settings" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "action_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "action_items" (
    "id" UUID NOT NULL,
    "action_plan_id" UUID NOT NULL,
    "finding_id" UUID,
    "title" VARCHAR(500) NOT NULL,
    "description" TEXT,
    "discipline" VARCHAR(30) NOT NULL,
    "priority" VARCHAR(3) NOT NULL DEFAULT 'P3',
    "impact" SMALLINT NOT NULL DEFAULT 3,
    "effort" SMALLINT NOT NULL DEFAULT 3,
    "urgency" SMALLINT NOT NULL DEFAULT 3,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "estimated_score_gain" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "owner_user_id" UUID,
    "due_date" TIMESTAMP(3),
    "status" VARCHAR(20) NOT NULL DEFAULT 'open',
    "acceptance_criteria" TEXT,
    "source_type" VARCHAR(20) NOT NULL DEFAULT 'finding',
    "manual_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "action_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rulesets" (
    "id" UUID NOT NULL,
    "key" VARCHAR(100) NOT NULL,
    "version" VARCHAR(20) NOT NULL,
    "score_type" VARCHAR(20) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
    "effective_at" TIMESTAMP(3),
    "definition" JSONB NOT NULL DEFAULT '{}',
    "changelog" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rulesets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visibility_prompts" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "language" VARCHAR(10) NOT NULL,
    "intent" VARCHAR(50),
    "topic" VARCHAR(100),
    "region" VARCHAR(100),
    "priority" SMALLINT NOT NULL DEFAULT 3,
    "source" VARCHAR(20) NOT NULL DEFAULT 'manual',
    "version" VARCHAR(10) NOT NULL DEFAULT '1.0',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visibility_prompts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visibility_runs" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "prompt_id" UUID NOT NULL,
    "provider" VARCHAR(50) NOT NULL,
    "model" VARCHAR(100) NOT NULL,
    "configuration" JSONB NOT NULL DEFAULT '{}',
    "status" VARCHAR(20) NOT NULL,
    "executed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "latency_ms" INTEGER,
    "cost_amount" DOUBLE PRECISION,
    "cost_currency" VARCHAR(3) DEFAULT 'USD',
    "normalized_response" JSONB,
    "confidence" DOUBLE PRECISION DEFAULT 0,
    "error_code" VARCHAR(50),

    CONSTRAINT "visibility_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integrations" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "provider" VARCHAR(50) NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "credentials" TEXT,
    "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "connected_by" UUID,
    "connected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3),
    "last_sync_at" TIMESTAMP(3),
    "error_state" TEXT,

    CONSTRAINT "integrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "actor_user_id" UUID,
    "action" VARCHAR(100) NOT NULL,
    "resource_type" VARCHAR(50),
    "resource_id" UUID,
    "ip_hash" VARCHAR(64),
    "user_agent_summary" VARCHAR(200),
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "urls_project_id_url_hash_key" ON "urls"("project_id", "url_hash");

-- CreateIndex
CREATE INDEX "analysis_runs_project_id_created_at_idx" ON "analysis_runs"("project_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "analysis_runs_organization_id_status_idx" ON "analysis_runs"("organization_id", "status");

-- CreateIndex
CREATE INDEX "findings_analysis_run_id_severity_status_idx" ON "findings"("analysis_run_id", "severity", "status");

-- CreateIndex
CREATE INDEX "findings_project_id_rule_key_created_at_idx" ON "findings"("project_id", "rule_key", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "scores_analysis_run_id_score_type_key" ON "scores"("analysis_run_id", "score_type");

-- CreateIndex
CREATE INDEX "action_items_action_plan_id_status_priority_idx" ON "action_items"("action_plan_id", "status", "priority");

-- CreateIndex
CREATE UNIQUE INDEX "rulesets_key_version_key" ON "rulesets"("key", "version");

-- CreateIndex
CREATE INDEX "visibility_runs_prompt_id_provider_executed_at_idx" ON "visibility_runs"("prompt_id", "provider", "executed_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_organization_id_occurred_at_idx" ON "audit_logs"("organization_id", "occurred_at" DESC);

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_entities" ADD CONSTRAINT "project_entities_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "urls" ADD CONSTRAINT "urls_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analysis_runs" ADD CONSTRAINT "analysis_runs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analysis_runs" ADD CONSTRAINT "analysis_runs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analysis_runs" ADD CONSTRAINT "analysis_runs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analysis_modules" ADD CONSTRAINT "analysis_modules_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id") REFERENCES "analysis_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_snapshots" ADD CONSTRAINT "page_snapshots_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id") REFERENCES "analysis_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "findings" ADD CONSTRAINT "findings_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "findings" ADD CONSTRAINT "findings_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "findings" ADD CONSTRAINT "findings_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id") REFERENCES "analysis_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidences" ADD CONSTRAINT "evidences_finding_id_fkey" FOREIGN KEY ("finding_id") REFERENCES "findings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scores" ADD CONSTRAINT "scores_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id") REFERENCES "analysis_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "action_plans" ADD CONSTRAINT "action_plans_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "action_items" ADD CONSTRAINT "action_items_action_plan_id_fkey" FOREIGN KEY ("action_plan_id") REFERENCES "action_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "action_items" ADD CONSTRAINT "action_items_finding_id_fkey" FOREIGN KEY ("finding_id") REFERENCES "findings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "action_items" ADD CONSTRAINT "action_items_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visibility_prompts" ADD CONSTRAINT "visibility_prompts_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visibility_runs" ADD CONSTRAINT "visibility_runs_prompt_id_fkey" FOREIGN KEY ("prompt_id") REFERENCES "visibility_prompts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "integrations" ADD CONSTRAINT "integrations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
