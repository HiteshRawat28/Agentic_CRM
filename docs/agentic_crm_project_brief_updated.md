# Agentic CRM for Sales --- Project Brief

> **Purpose of this document:** This file is the reusable source of
> truth for future ChatGPT conversations about the project. Upload or
> attach it in a new chat instead of explaining the project again.
>
> **Source:** OSWAR Teck problem statement titled **"Agentic CRM for
> sales"** (provided as an image).\
> **Important:** Requirements explicitly stated in the problem statement
> are separated from practical interpretations and implementation
> suggestions. Do not treat suggestions as confirmed company
> requirements.

------------------------------------------------------------------------

## 1. Project overview

**Project name:** Agentic CRM for Sales\
**Company:** OSWAR Teck\
**Business context:** OSWAR Teck has an AI-powered predictive
maintenance system that it wants to sell to industrial buyers.

The project is to **design and build one custom web portal from our own codebase** that helps OSWAR Teck find industrial buyers and manage the complete sales journey, from first contact through renewal. Do not use an existing CRM product or hosted CRM platform as the portal foundation. General-purpose frameworks, libraries, databases, infrastructure and approved third-party data/integration APIs may be used; see the authoritative custom-build constraint in Section 17.

The portal should use an AI sales agent to automate routine sales work.
It should maintain customer and deal information in a CRM, communicate
with prospects through multiple channels, track sales activities, and
allow human sales staff to monitor the process and handle exceptions.

### The problem being solved

A conventional B2B sales process requires people to do many repetitive
tasks:

-   Find suitable industrial companies and decision-makers.
-   Verify contact information and qualify potential buyers.
-   Contact prospects and answer enquiries.
-   Make and receive calls.
-   Follow up with interested prospects.
-   Schedule product demonstrations.
-   Prepare quotations and negotiate prices.
-   Track approvals, purchase orders, payments and delivery handoffs.
-   Keep deal stages and next actions up to date.
-   Identify stalled deals and future renewal or expansion
    opportunities.

The proposed Agentic CRM brings these activities into one system and
lets an AI agent carry out routine tasks under company-approved rules.

**In simple terms:** Find the right industrial buyers, communicate with
them, move interested buyers through the sales process, and convert them
into customers---with AI handling routine work and people handling
exceptions.

------------------------------------------------------------------------

## 2. Operating modes in the problem statement

The problem statement describes two modes.

### Option 01 --- Sales Copilot

**Status in the problem statement:** Optional review mode.

The AI agent: - Researches leads. - Drafts replies. - Suggests next
steps. - Prepares proposed actions.

A sales representative approves calls, messages and quotations before
the agent acts.

This mode is an AI assistant for a human salesperson.

### Option 02 --- Autonomous Sales Agent

**Status in the problem statement:** Default mode.

The agent: - Makes calls. - Replies to customers. - Follows up within
approved rules. - Routes custom pricing, technical questions and
exceptions to a sales representative.

The key distinction is that the agent can execute routine sales actions
without requiring staff approval for every action. Exceptions are
escalated to people.

### Main project interpretation

Build the system primarily around **Option 02 (Autonomous Sales
Agent)**. Keep the design flexible enough to support the review/approval
behaviour of Option 01.

Do not interpret "autonomous" as unrestricted. The agent must follow
company rules, consent requirements, pricing limits and escalation
policies.

------------------------------------------------------------------------

## 3. Six mandatory responsibilities

The problem statement says both options must handle the following six
areas.

### 3.1 Find and qualify leads

The system must: - Find industrial plants and potential buyer
companies. - Identify decision-makers. - Capture enquiries. - Verify
contact details. - Merge duplicate records. - Rank leads by fit and
buying intent.

**Meaning:** Build a reliable list of potential customers and identify
which ones are most likely to need the predictive maintenance product.

**Example:** A steel plant with extensive machinery and a relevant
maintenance decision-maker may be a stronger prospect than a company
with little apparent need for the solution.

**Potential lead fields (implementation suggestion):** - Company name
and website. - Industry and location. - Plant/facility details, where
available. - Contact name and role. - Email and phone. - Source of the
lead. - Verification status. - Fit score and buying-intent score. -
Qualification notes. - Assigned owner and current status.

The problem statement does not specify a particular lead database or
web-data provider.

### 3.2 Make and receive AI voice calls

The system must: - Make and receive AI voice calls. - Check consent. -
Introduce the caller as an AI. - Ask whether the person has a minute. -
Listen for downtime issues. - Handle interruptions. - Transfer the call
to a human representative when required.

**Meaning:** The agent must support real phone conversations, not only
text chat.

A safe, practical call flow: 1. Start the call using an approved calling
service. 2. Identify the agent as an AI assistant. 3. Check whether it
is a suitable time and obtain/confirm required consent. 4. Understand
the prospect's needs and questions. 5. Answer only using approved
product/company information. 6. Offer a next step, such as sending
information or scheduling a demo. 7. Save the call outcome and
transcript/summary as permitted. 8. Escalate to a human if the request
is outside the agent's authority.

Consent, recording and outreach rules must comply with applicable laws
and company policy. The exact legal and provider requirements need to be
confirmed before implementation.

### 3.3 Manage every conversation

The system must manage conversations from: - Email. - WhatsApp. - Web
chat.

It must save: - Searchable live transcripts. - Approved recordings. -
Summaries. - Customer objections.

**Meaning:** Conversations across channels should be available in one
customer history, rather than being isolated in separate tools.

**Practical interpretation:** If a customer first messages on WhatsApp,
then emails a technical question, the CRM should connect both
interactions to the same company/contact when identity can be matched
reliably.

Do not assume that every message from similar names or phone numbers
belongs to the same person. Identity matching should be verified and
duplicates should be handled carefully.

### 3.4 Follow up and book demos

The system must: - Call back for updates. - Book demos. - Send
reminders. - Reschedule missed meetings. - Stop outreach when a person
opts out.

**Meaning:** The agent should manage the next action and timing, not
simply respond once and forget the prospect.

Every follow-up should have a reason, a due date/time, a channel and a
status. Opt-out must suppress future promotional outreach as required by
policy.

### 3.5 Close and grow accounts

The system must: - Send quotes. - Track approvals. - Track orders. -
Track payments. - Hand off to delivery. - Flag renewal or expansion
opportunities.

**Meaning:** The CRM must support the sales process after a prospect
becomes interested, including commercial documents and account growth.

The problem statement further says that by default: - The agent handles
routine sales tasks without staff approval. - It creates a tailored
quote. - It negotiates within approved limits. - It sends a purchase
order once the buyer approves the final quote. - Only exceptions go to
the sales team.

**Important distinction:** The buyer's approval of the final quotation
is a required condition before the purchase order is sent. The exact
purchase-order format, signing authority, payment process and
ERP/accounting integration are not specified and must be confirmed.

### 3.6 Keep the pipeline current

The system must: - Update deal stage. - Update deal owner. - Update the
next task after each interaction. - Flag stalled deals. - Forecast
revenue by representative or region.

**Meaning:** The CRM should reflect the latest known status of each
opportunity. The agent should update the pipeline when a meaningful
event happens, and the dashboard should show the saved, current
information.

A practical set of stages could be: 1. New lead. 2. Qualified. 3.
Contacted. 4. Engaged / interested. 5. Demo scheduled. 6. Demo
completed. 7. Proposal / quote sent. 8. Negotiation. 9. Won. 10. Lost.
11. Renewal / expansion.

These stage names are a suggested implementation, not an exact list
mandated by the problem statement. Confirm the final sales stages with
OSWAR Teck.

------------------------------------------------------------------------

## 4. End-to-end practical workflow

Example scenario: the system identifies **Pune Steel** as a possible
buyer of OSWAR Teck's predictive maintenance system.

### Step 1 --- Lead discovery

A lead source provides information about an industrial company. The
system imports or captures the company and source details.

Possible sources (to be selected later): - Company website research. -
Licensed business/company databases. - Inbound website enquiries. -
Existing company records. - Manually entered leads. - Trade-event or
referral lists.

### Step 2 --- Lead verification and qualification

The system checks for duplicates, verifies contact details where
possible, identifies relevant decision-makers and evaluates fit and
buying intent.

The lead receives a score and qualification notes. A salesperson or the
agent can prioritize high-quality leads.

### Step 3 --- CRM record creation

The system creates or updates: - Company/account. - Contact/person. -
Lead. - Opportunity/deal, when appropriate.

The source of the lead and the verification status should be retained.

### Step 4 --- First contact

The agent chooses an allowed channel and contacts the prospect. For
voice calls, it follows the consent and AI-introduction requirements.

The agent records the outcome: no answer, callback requested, not
interested, interested, opt-out, or another appropriate result.

### Step 5 --- Conversation and customer context

The customer may ask about: - What the predictive maintenance system
does. - Supported machines or data sources. - Implementation and
installation. - Pricing. - Expected business value. - Technical
requirements.

The agent uses approved company/product information. It saves the
conversation, summary, questions and objections against the correct
account/contact.

If it cannot answer reliably or the question needs specialist input, it
escalates rather than inventing an answer.

### Step 6 --- Follow-up

The agent creates the next task with a due date and channel. It sends an
appropriate follow-up or callback, while respecting opt-outs and contact
rules.

### Step 7 --- Demo booking

If the prospect is interested, the agent checks available slots through
the chosen calendar/booking integration, books the demo and sends
confirmation/reminders.

After the demo, it records the outcome, requirements, objections and
next action.

### Step 8 --- Tailored quotation

The agent gathers the requirements needed for a quote and uses an
approved pricing/quotation process.

The quote should include the applicable product/service, scope, price,
taxes/terms where configured, validity and other approved details. The
exact quote template and pricing model must be provided by the company.

### Step 9 --- Negotiation within limits

The agent can negotiate only within configured limits, such as an
approved discount range or price floor.

If the requested terms exceed its authority, or an exception occurs, it
sends the case to a salesperson with the relevant conversation and deal
context.

### Step 10 --- Buyer approval and purchase order

Once the buyer approves the final quotation, the system generates/sends
the purchase order according to the company's approved process.

The CRM records the quote version, buyer approval and purchase-order
status.

### Step 11 --- Order, payment and delivery handoff

The system tracks order and payment status using the relevant internal
process or integration. It hands the account/order information to the
delivery team.

The precise payment and delivery integrations are not described in the
source and need confirmation.

### Step 12 --- Account growth

The system tracks renewal dates and may flag expansion opportunities. It
can create reminders and tasks for the relevant account owner.

### Throughout the workflow

Every meaningful interaction should update the CRM: - Latest
conversation and outcome. - Lead/deal stage. - Owner. - Next action and
due date. - Quote/order/payment status, where applicable. - Escalation
status.

The dashboard should read from the same central records so it reflects
the latest saved state.

------------------------------------------------------------------------

## 5. High-level data flow and system architecture

The following is a practical architecture interpretation of the
requirements. It is not an architecture diagram supplied by OSWAR Teck.

``` text
LEAD / ENQUIRY SOURCES
  - Company research and approved data providers
  - Website forms
  - Email / WhatsApp
  - Incoming phone calls
  - Manual entry / existing records
             |
             v
LEAD INGESTION AND MANAGEMENT
  - Import / parse
  - Validate contact details
  - Deduplicate companies and contacts
  - Identify decision-makers
  - Qualify and score leads
             |
             v
CENTRAL CRM DATABASE
  - Accounts / companies
  - Contacts
  - Leads
  - Deals / opportunities
  - Conversations and messages
  - Calls and call outcomes
  - Tasks and follow-ups
  - Demos / meetings
  - Quotes and quote versions
  - Orders and payments
  - Audit events
             |
             v
AI SALES AGENT / ORCHESTRATOR
  - Reads relevant CRM context
  - Understands the customer's request
  - Chooses an allowed next action
  - Calls approved tools / integrations
  - Records the result
  - Schedules the next action
             |
       +-----+---------------------+
       |                           |
       v                           v
COMMUNICATION TOOLS           SALES WORKFLOW TOOLS
- Email                      - Lead scoring
- WhatsApp                   - Follow-up scheduler
- Voice calling              - Calendar / demo booking
- Web chat                   - Product knowledge retrieval
                             - Quote generation
                             - Pricing validation
                             - Purchase-order workflow
                             - Order/payment status
       |                           |
       +-------------+-------------+
                     |
                     v
             RULES AND HUMAN HANDOFF
             - Consent / opt-out checks
             - Approved product information
             - Pricing and discount limits
             - Role permissions
             - Exception routing
             - Human review / intervention
                     |
                     v
              CRM DASHBOARD
              - KPIs and pipeline
              - Accounts and deals
              - Conversations
              - Tasks and demos
              - Quotes / orders
              - Revenue and forecasts
              - Exceptions and audit history
```

### Core architectural principle

The LLM should not be allowed to perform sensitive business operations
just by generating text.

For example: - The agent may propose a discount, but a pricing tool must
validate it against company rules. - The agent may suggest a meeting,
but a calendar integration must confirm availability and create the
booking. - The agent may prepare a quote, but the quotation service
should calculate prices from approved data. - The agent may prepare a
purchase order, but the workflow must verify buyer approval and the
required permissions before sending it.

Use tools/services for actions and validations; use the AI model for
understanding, reasoning and choosing among permitted actions.

------------------------------------------------------------------------

## 6. Dashboard requirements

The problem statement includes an illustrative sales dashboard with
filters/labels for **This month** and **All reps**.

### 6.1 KPI cards shown in the problem statement

The example displays:

  Metric      Illustrative value
  --------- --------------------
  Leads                      120
  Calls                       86
  Replies                     42
  Demos                       18
  Orders                       6
  Revenue                   ₹12L

These are **illustrative figures from the image**, not actual OSWAR Teck
data or targets.

The dashboard should make it possible to filter the figures by the
relevant time period and salesperson, as suggested by the example.

### 6.2 Account / deal table shown in the problem statement

The example table has these columns:

  Column        Purpose
  ------------- --------------------------------
  Account       Customer company
  Stage         Current deal stage
  Next action   What should happen next
  Owner         Person or AI agent responsible

Illustrative rows in the source:

  -----------------------------------------------------------------------
  Account           Stage             Next action       Owner
  ----------------- ----------------- ----------------- -----------------
  Pune Steel        Pilot review      Call Tuesday      AI agent
                                      after budget      
                                      review            

  Nashik Motors     New enquiry       Reply with sensor AI agent
                                      requirements      

  Surat Textiles    Proposal          Approve requested Sales lead
                                      discount          
  -----------------------------------------------------------------------

### 6.3 Useful dashboard sections

The source explicitly requires the pipeline to remain current and
revenue to be forecast by representative or region. The following layout
is a practical way to support that.

1.  **Overview / KPIs**
    -   Leads, calls, replies, demos, orders and revenue.
2.  **Sales pipeline**
    -   Deal counts and values by stage.
3.  **Accounts and deals**
    -   Account, stage, next action, owner, value and last activity.
4.  **Conversation activity**
    -   Recent calls, emails, WhatsApp messages and web chats.
    -   Transcripts/summaries and customer objections.
5.  **Tasks and follow-ups**
    -   Due today, overdue, upcoming callbacks and demos.
6.  **Quotes and orders**
    -   Draft/sent/approved quotes, negotiations, purchase orders and
        payment status.
7.  **Revenue analytics**
    -   Revenue by salesperson and region, conversion and forecasts.
8.  **Exceptions / human handoff**
    -   Technical questions, pricing exceptions, failed actions and
        cases awaiting a human.
9.  **Account detail page**
    -   Complete company/contact history, conversations, activities,
        demos, quotes, orders and next action.

**Dashboard design principle:** It should be an operational workspace,
not only a page of charts. A user should be able to open a deal,
understand its full history and take the next action.

------------------------------------------------------------------------

## 7. Human handoff and business guardrails

The autonomous agent must know when it is allowed to act and when it
must stop and ask a person.

Examples:

  -----------------------------------------------------------------------
  Situation                           Expected behaviour
  ----------------------------------- -----------------------------------
  Routine product question covered by Answer using approved information
  approved material                   

  Customer asks for a demo            Book through the approved calendar
                                      workflow

  Follow-up is due and contact is     Send/call according to policy
  permitted                           

  Requested discount is within        Continue within the pricing rules
  approved limit                      

  Requested discount exceeds the      Escalate to the authorized
  limit                               salesperson

  Technical question is not covered   Escalate to the technical/sales
  by approved information             team

  Customer asks for a custom or       Escalate
  non-standard commitment             

  Customer opts out                   Stop applicable outreach and record
                                      the opt-out

  Tool fails or action result is      Do not claim success; retry safely
  uncertain                           or escalate

  Buyer has not approved the final    Do not send the purchase order
  quote                               
  -----------------------------------------------------------------------

Recommended safeguards (implementation suggestions): - Role-based access
control. - Consent and opt-out checks before outreach. - Configurable
pricing limits and approval rules. - Approved product knowledge base. -
Human escalation queue. - Audit trail for agent actions and changes. -
Idempotency / duplicate-action protection for calls, messages, bookings
and orders. - Clear status for pending, successful, failed and escalated
actions.

------------------------------------------------------------------------

## 8. Suggested application modules

This is a proposed breakdown for implementation.

  -----------------------------------------------------------------------
  Module                              Responsibility
  ----------------------------------- -----------------------------------
  Authentication and roles            Login and permissions for admins,
                                      managers and sales representatives

  Dashboard                           KPIs, pipeline, activities,
                                      forecasts and exceptions

  Lead discovery and import           Capture leads from selected sources

  Lead qualification                  Verification, deduplication, fit
                                      and intent scoring

  Accounts and contacts               Company and decision-maker records

  Deals / pipeline                    Stages, owners, values and next
                                      actions

  AI agent / orchestrator             Understand context, plan and
                                      execute permitted actions

  Knowledge base                      Approved company, product and
                                      technical information

  Omnichannel communication           Email, WhatsApp, web chat and voice

  Conversation history                Messages, transcripts, summaries
                                      and objections

  Follow-up manager                   Tasks, reminders, callbacks and
                                      opt-out handling

  Demo scheduling                     Calendar availability, booking and
                                      reminders

  Quotation and pricing               Tailored quotes and approved
                                      pricing rules

  Orders and payments                 Purchase orders, order tracking and
                                      payment status

  Human handoff                       Exception queue and human
                                      intervention

  Reporting and forecasting           Performance by
                                      representative/region and
                                      stalled-deal reports

  Audit and settings                  Agent activity logs, business rules
                                      and configuration
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 9. Suggested development order

Build the project in stages. First create a working CRM foundation, then
add agent capabilities and integrations.

### Phase 1 --- CRM foundation

-   Authentication and roles.
-   Company/account and contact management.
-   Lead and deal records.
-   Sales pipeline.
-   Basic dashboard with real database data.

### Phase 2 --- Lead intelligence

-   Lead import and capture.
-   Duplicate detection.
-   Contact verification workflow.
-   Lead qualification and scoring.
-   Lead source tracking.

### Phase 3 --- AI agent foundation

-   Agent orchestration.
-   CRM context retrieval.
-   Approved knowledge base.
-   Tool calling.
-   Action logging.
-   Human escalation rules.

### Phase 4 --- Communication

-   Email integration.
-   WhatsApp integration.
-   Web chat.
-   Voice calling (make and receive).
-   Conversation history and summaries.
-   Consent and opt-out handling.

### Phase 5 --- Sales automation

-   Follow-up scheduling.
-   Demo booking.
-   Reminders and rescheduling.
-   Quote creation.
-   Pricing validation and negotiation limits.

### Phase 6 --- Closing and operations

-   Buyer approval capture.
-   Purchase-order workflow.
-   Order and payment tracking.
-   Delivery handoff.
-   Renewal and expansion reminders.

### Phase 7 --- Reporting and reliability

-   Revenue forecasting by representative/region.
-   Stalled-deal alerts.
-   Agent performance monitoring.
-   Failure handling and safe retries.
-   Security, audit and end-to-end testing.

The exact order may change based on available APIs, project time and the
company's priorities.

------------------------------------------------------------------------

## 10. Important terms

  -----------------------------------------------------------------------
  Term                                Simple meaning
  ----------------------------------- -----------------------------------
  CRM                                 Software used to manage customers,
                                      conversations and sales

  Lead                                A person or company that may become
                                      a customer

  Account                             A company/customer record

  Contact                             A person working at an account

  Decision-maker                      Person who influences or approves a
                                      purchase

  Lead qualification                  Checking whether a lead is a good
                                      potential buyer

  Lead score                          A score used to prioritize leads

  Buying intent                       How strongly a prospect appears to
                                      be considering a purchase

  Deal / opportunity                  A potential sale being tracked

  Sales pipeline                      The stages through which a deal
                                      moves

  Follow-up                           A later contact to continue the
                                      sales process

  Demo                                A product demonstration

  Quote / quotation                   A commercial offer with price and
                                      terms

  Negotiation                         Discussion to agree on commercial
                                      terms

  Purchase order (PO)                 Buyer's formal order document

  Human handoff                       Transferring a case from AI to a
                                      person

  Agentic AI                          AI that can use tools and take
                                      actions toward a goal, within rules

  Omnichannel                         Managing customer interactions
                                      across multiple communication
                                      channels
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 11. What is specified and what is still undecided?

Do not silently assume that implementation choices below are confirmed
by the problem statement.

### Explicitly specified by the problem statement

-   One web portal for OSWAR Teck's sales process.
-   The product being sold is OSWAR Teck's AI-powered predictive
    maintenance system.
-   Two modes: Sales Copilot (optional review mode) and Autonomous Sales
    Agent (default mode).
-   Lead discovery and qualification.
-   AI voice calls, both making and receiving.
-   Consent checks and AI identification during calls.
-   Handling interruptions and transferring calls to a representative.
-   Email, WhatsApp and web chat conversation management.
-   Saving searchable live transcripts, approved recordings, summaries
    and objections.
-   Follow-ups, demo booking, reminders and rescheduling missed
    meetings.
-   Stopping outreach on opt-out.
-   Quotes, approvals, orders, payments and delivery handoff.
-   Renewal and expansion opportunity flags.
-   Updating deal stage, owner and next task after interactions.
-   Flagging stalled deals.
-   Forecasting revenue by representative or region.
-   Autonomous handling of routine tasks within approved rules.
-   Tailored quotes and negotiation within approved limits.
-   Sending a purchase order once the buyer approves the final quote.
-   Routing exceptions to the sales team.
-   An illustrative dashboard with Leads, Calls, Replies, Demos, Orders
    and Revenue KPIs, plus an Account / Stage / Next Action / Owner
    table.

### Not specified --- decisions required before or during implementation

-   Frontend framework and design system.
-   Backend language/framework and API style.
-   Database and hosting provider.
-   AI model/provider and agent framework.
-   Lead discovery sources and data-provider licences.
-   Email, WhatsApp and telephony providers.
-   Voice agent / speech-to-text / text-to-speech provider.
-   Calendar integration.
-   Product knowledge documents and technical FAQ.
-   Actual product catalogue, pricing, discount limits and quote
    templates.
-   Purchase-order format and approval/signature process.
-   Payment, ERP, accounting and delivery integrations.
-   User roles and exact permissions.
-   Exact pipeline stages and lead-scoring formula.
-   Data retention, recording consent and privacy requirements.
-   Expected scale, budget, timeline and deployment environment.
-   Whether the project is a prototype, MVP or production deployment.

These should be confirmed with the project owner/company. For a student
or prototype implementation, use clearly labelled mock data and sandbox
integrations where real company access is unavailable.

------------------------------------------------------------------------

## 12. Guidelines for future project discussions

When continuing this project in another chat:

1.  Treat this document and the original OSWAR Teck problem statement as
    the project context.
2.  Preserve the distinction between **explicit requirements** and
    **implementation suggestions**.
3.  Focus on the default Autonomous Sales Agent mode, while retaining
    the optional Sales Copilot mode.
4.  Do not reduce the project to a chatbot. It is a CRM plus an agent
    that uses tools to perform sales workflows.
5.  Do not claim that an action happened unless the relevant integration
    confirms it.
6.  Enforce consent, opt-out, pricing and approval rules.
7.  Keep customer, conversation and deal information connected through
    the CRM.
8.  Prefer simple, maintainable architecture and explain technical
    concepts in clear, simple English.
9.  Before selecting providers, APIs or frameworks, identify the
    requirement they fulfil and any assumptions or costs.
10. If a detail is missing, call it out rather than inventing a company
    policy or business fact.

### One-line project summary

**Build an AI-powered B2B sales CRM for OSWAR Teck that finds and
qualifies industrial buyers, manages omnichannel conversations, follows
up and books demos, prepares quotes, negotiates within approved limits,
processes buyer-approved purchase orders, and keeps the sales pipeline
and revenue dashboard up to date---with human staff handling
exceptions.**

---

# 13. Problem 1 — Lead discovery and qualification: research and design addendum

> **Status:** Design-stage specification. This section records the decisions made during project planning and research. It is not evidence that any feature has been implemented or that OSWAR Teck has approved every proposed business rule.
>
> **Last research review:** 26 December 2026. External provider features, prices, credit rules, API access and terms can change. Re-check the linked official documentation before implementation and before committing to a paid plan.

## 13.1 Confirmed initial Ideal Customer Profile (ICP)

The user has confirmed these initial assumptions for Problem 1:

| Dimension | Initial decision |
|---|---|
| Geography | India |
| Target industries | Steel, automobile and textile |
| Discovery target | Both companies and their relevant decision-makers |
| Product being sold | OSWAR Teck's AI-powered predictive maintenance system |
| Discovery order | Company/facility first, then relevant people associated with the company or facility |

Interpretation: target companies that **operate manufacturing facilities in India**. A company does not need to have its headquarters in India if it operates relevant manufacturing facilities in India. The target is not every business classified under one of the three industries; there must be evidence of relevant industrial/manufacturing operations.

### Initial industry segmentation

These are practical starting segments, not confirmed OSWAR Teck product-compatibility rules.

**Steel**
- High-priority candidates: integrated steel plants, steel rolling mills, steel processing plants, foundries and casting plants.
- Review based on scale and machinery: steel fabrication units and smaller processors.
- Normally exclude from the first target list: steel traders, brokers and distributors that do not operate manufacturing facilities.

**Automobile / automotive manufacturing**
- High-priority candidates: automobile OEM manufacturing plants, automotive component manufacturers, forging/casting facilities, CNC/machining plants, stamping and fabrication plants.
- Normally exclude: dealerships, repair garages and vehicle retailers that do not operate relevant manufacturing facilities.

**Textile**
- High-priority candidates: spinning mills, weaving mills, textile processing/dyeing plants, knitting plants and integrated textile mills.
- Review based on equipment scale and maintenance needs: garment assembly/stitching units.
- Do not classify a textile trader or apparel retailer as a manufacturing prospect without evidence of its own factory operations.

### Buyer personas to search for

Search for multiple relevant contacts at each suitable account when data is available. The same company may have multiple plants and multiple people involved in the buying decision.

| Priority | Job-title examples | Likely role in evaluation |
|---|---|---|
| High | Head of Maintenance, Maintenance Head, Maintenance Manager, Reliability Head | Understands equipment condition, breakdowns and maintenance needs |
| High | Plant Manager, Factory Manager, Works Manager | Responsible for plant performance and operations |
| High | Head of Engineering, Engineering Manager | May assess technical feasibility and integration |
| Medium | Operations Director, Head of Operations, Production Head | Owns operational performance and production continuity |
| Medium | Managing Director, CEO, Business Owner | May sponsor or approve a purchase, especially in smaller firms |
| Context-dependent | Procurement Manager, Purchase Head | May manage supplier onboarding and commercial procurement; not necessarily the technical buyer |

Do not assume the first person found is the economic buyer or final approver. Preserve role and seniority, and allow several contacts to be associated with one company/facility.

## 13.2 Qualification principle

A company being in a target industry is not enough to qualify it. The strongest prospects are Indian businesses with confirmed manufacturing facilities, relevant machinery or production processes, and a plausible need for predictive maintenance.

Keep these concepts separate:

1. **Company fit:** How suitable the business and its operations appear for the product.
2. **Buying intent:** Whether there is a genuine, observed signal that the company may be considering a purchase.
3. **Data confidence:** How reliable and recent the information is.
4. **Contact relevance:** Whether a discovered person appears to have a relevant role in maintenance, plant operations, engineering, production, procurement or purchasing decisions.

A high-fit company with no known buying signal is still a useful prospect. Missing intent data must be represented as `unknown` or `not_observed`, not treated as proof of zero interest. Data confidence must not be confused with fit or intent.

## 13.3 Proposed discovery sources and what each is for

Use more than one type of source, but store the provenance of every imported record and material claim. Provider choice is provisional until Indian coverage, permitted use, accuracy and cost have been tested.

### A. Apollo — primary B2B data-provider candidate

Official documentation:
- [Apollo Company Search API](https://docs.apollo.io/reference/organization-search)
- [Apollo People Search API](https://docs.apollo.io/reference/people-api-search)
- [Apollo People API overview](https://docs.apollo.io/reference/people)
- [Apollo People Enrichment](https://docs.apollo.io/docs/enrich-people-data)
- [Apollo Company Enrichment](https://docs.apollo.io/reference/organization-enrichment)
- [Apollo API pricing and credits](https://docs.apollo.io/docs/api-pricing)
- [Apollo API rate limits](https://docs.apollo.io/reference/rate-limits)

Use Apollo as a candidate source for company discovery, professional discovery and enrichment. Search companies by location, industry/category and other supported filters; search people by company, location, job title and supported professional filters.

Implementation details verified in the documentation reviewed on 26 December 2026:
- Company Search consumes credits (the current docs state one credit per page, with up to 100 results per page).
- People Search does not itself return email addresses or phone numbers. Use a separate people-enrichment operation for available contact details.
- People enrichment can consume credits depending on the data returned and enrichment options; the pricing page describes variable consumption.
- Company enrichment consumes credits under the currently documented plan rules.
- Rate limits and eligibility depend on the account plan and endpoint.

**Engineering consequence:** Do not enrich every person returned by People Search. First discover and shortlist companies, then identify role-relevant people, then enrich only the best candidates. Read the workspace's actual billing/credit dashboard and current API documentation before running bulk jobs. Never hard-code provider credit values as permanent constants.

Apollo is a candidate provider, not the canonical CRM database. Copy only the fields allowed by the applicable provider contract and data-use terms. Retain the Apollo provider record ID and retrieval timestamp where permitted.

### B. Exa — web discovery and company research candidate

Official documentation:
- [Exa Search API quickstart](https://exa.ai/docs/search/quickstart)
- [Exa Contents API quickstart](https://exa.ai/docs/contents/quickstart)

Use Exa to find relevant public web pages and retrieve useful page content. Natural-language queries can search for Indian manufacturers, plants, processes and company-specific evidence. Search results can include highlights or page contents. Its structured output capability may help extract fields into a defined JSON schema, but the application must still validate the result.

Example research questions (illustrative):
- "Indian steel rolling mill manufacturer official website plant locations"
- "Automotive component manufacturer with factory in Pune India"
- "Textile spinning and weaving mill manufacturer in Gujarat India"
- "Official company page describing manufacturing facilities and products"

**Engineering consequence:** Treat Exa output as research material, not verified truth. Save the source URL, page title, retrieval date and supporting excerpt for each fact. Prefer official company pages, statutory/official records and reputable industry sources. If evidence conflicts, record the conflict and lower confidence instead of silently choosing one answer.

### C. Indian official company information and industry classification

Useful official resources:
- [MCA Corporate Data Management — Company Master Details](https://www.mcacdm.nic.in/company-master-details.php)
- [MoSPI NIC-2008 Code Finder](https://www.mospi.gov.in/nic-2008-codefinder)
- [MoSPI NIC-2008 classification document](https://mospi.gov.in/uploads/documents/publicDocuments/1760616645687-nic_2008_17apr09.pdf)

Use MCA company master information as a possible source for checking legal-entity identity and company master details. It is not a source for plant-level machinery details or verified personal contact details. Do not assume the portal provides a supported bulk API or unrestricted automated export; check its current access conditions and use only permitted access methods.

Use NIC-2008 as a normalization/reference taxonomy for Indian economic activities. It helps map different descriptions into standard industry categories. It must not be the only qualification method: a legal entity's registered industry classification does not prove that a particular facility is operating or that it is a suitable predictive-maintenance buyer.

### D. Industry associations and directories — seed-list candidates

Examples reviewed:
- [Indian Steel Association — members](https://indsteel.org/our-members/): useful as a starting list of established steel-sector organizations/members. It is not a complete list of every steel manufacturer in India.
- [ACMA — member search](https://acma.in/member-search.php): useful for discovering automotive component manufacturers and products manufactured.
- [ACMA — ordinary membership criteria](https://www.acma.in/ordinary-members.php): the published criteria refer to firms operating in India, owning a factory and manufacturing auto components/accessories, so association membership can be a useful positive clue. It still does not prove the exact plant or machinery fit of every member.

For textiles, identify and evaluate relevant national/regional textile associations, mill associations and industrial-cluster directories before adding a specific source adapter. Do not assume that a directory is complete, machine-readable or licensed for bulk extraction.

Association data should seed discovery and corroborate company activity. It should not replace company-level verification or be treated as a universal list.

### E. Inbound and user-provided lead sources

Support these sources in the overall design:
- OSWAR Teck website forms and demo requests.
- Manually entered leads.
- CSV/XLSX uploads.
- Existing company/customer records.
- Referrals, events and trade-show lists supplied by authorized staff.

These records should enter the same normalization, deduplication and qualification pipeline. Preserve the original source and the time received. Inbound interest may supply an intent signal, but capture the actual enquiry and consent/preferences rather than inferring intent from the fact that a record exists.

### F. Contact email and phone enrichment/verification

Candidate:
- [Hunter API documentation](https://hunter.io/api-documentation)

Hunter provides domain search, email finding, email verification and related enrichment features. Its verification response can include statuses such as `valid`, `invalid`, `accept_all`, `webmail`, `disposable` and `unknown`.

**Engineering consequence:** `accept_all` and `unknown` are not equivalent to a confirmed working personal mailbox. Store the exact status, provider, checked-at timestamp and source/provenance. Do not treat an email as verified simply because it follows a company's email pattern. Phone number validation/ownership is a separate process from email verification.

Evaluate Apollo's available contact details and Hunter against a small common test set before paying for both. Select one default path based on match rate, accuracy, coverage in India, total cost, data freshness and permitted use. A waterfall provider strategy can be considered later, but it should have explicit per-provider cost limits.

## 13.4 Industry taxonomy and evidence rules

Use a normalized internal taxonomy for the three target sectors and their sub-industries. NIC-2008 can be a reference taxonomy, while the CRM stores a readable internal category and any source-provided industry code separately.

Proposed hierarchy:

```text
Manufacturing
  Steel
    Integrated steel
    Rolling mill
    Steel processing
    Foundry / casting
    Fabrication
  Automobile and automotive components
    Vehicle OEM
    Auto components
    Forging / casting
    CNC / machining
    Stamping / fabrication
  Textile
    Spinning
    Weaving
    Processing / dyeing
    Knitting
    Integrated textile mill
```

For each company/facility claim, retain evidence fields where available:
- Claim/field name (e.g. `manufacturing_activity`, `plant_location`, `sub_industry`).
- Extracted value.
- Source type (official website, government portal, association, B2B provider, news, other).
- Source URL and page title.
- Supporting text/highlight or a concise excerpt.
- Retrieved-at timestamp.
- Evidence confidence and whether it is direct or inferred.
- Review status (unreviewed, accepted, rejected, conflicting, stale).

Do not allow the LLM to create facts without source references. Distinguish a directly stated fact from an inference. Example: "Company website lists a rolling mill at Site A" is direct evidence; "the company probably has large motors" is an inference and must not be represented as confirmed machinery information.

## 13.5 Recommended multi-stage discovery pipeline

The pipeline should be asynchronous and resumable. A single user request may create many provider calls and research tasks, so do not keep a browser/API request open while all work is performed.

```text
1. User creates discovery campaign
        |
2. Validate campaign filters and quotas
        |
3. Discovery orchestrator creates jobs
        |
4. Search approved sources (Apollo / Exa / directory / inbound)
        |
5. Store source records and raw provider references
        |
6. Normalize company names, domains, locations and industries
        |
7. Resolve exact duplicates; flag uncertain possible duplicates
        |
8. Enrich shortlisted companies and find facility evidence
        |
9. Search for relevant decision-makers at qualified companies
        |
10. Enrich only selected contacts; verify available contact details
        |
11. Calculate company fit, intent, data confidence and contact relevance
        |
12. Save canonical CRM records and campaign results
        |
13. Put ambiguous matches or low-confidence records in a review queue
```

Expected campaign filters:
- Country (initially India).
- Target industry and sub-industry.
- State/city/industrial cluster (optional; all India is allowed).
- Minimum/maximum employee or revenue bands (optional, only when meaningful and available).
- Manufacturing/facility keywords.
- Target company count or provider-call budget.
- Contact role titles/seniority.
- Whether contact enrichment is enabled.
- Source selection and permitted provider limits.

Campaigns should be created separately for Steel, Automobile and Textile initially. This makes quality, cost and discovery coverage measurable by industry. Avoid sending one broad, ambiguous query to every provider.

## 13.6 Proposed qualification and scoring model

These are initial configurable defaults for prototyping and must be calibrated with OSWAR Teck's actual product capabilities and feedback from sales staff.

### A. Company Fit Score (0–100)

| Factor | Initial weight | What the system should look for |
|---|---:|---|
| Industry/sub-industry relevance | 20 | Target manufacturing segment rather than trader/retailer |
| Confirmed manufacturing operations | 25 | Evidence of operating factory/plant and production activity |
| Machinery/equipment intensity | 25 | Evidence of production machinery, industrial processes, continuous operations or maintenance-critical assets |
| Plant scale/operational complexity | 15 | Multiple lines/facilities, production complexity or scale indicators where verifiable |
| Geographic/service coverage | 10 | Facility is in a region OSWAR Teck can serve; actual coverage must be confirmed |
| Product compatibility | 5 | Known compatibility with OSWAR Teck's actual supported machines, sensors and data requirements |
| **Total** | **100** | |

The product-compatibility weight is provisional and intentionally small until OSWAR Teck supplies product specifications. Once supported machinery, sensors, connectivity, deployment requirements and exclusions are known, product compatibility may need to become a stronger criterion or a hard qualification gate.

A company with a target industry label but no evidence of manufacturing operations should not pass the qualification gate. A trader/distributor without a factory should normally be excluded from this ICP.

### B. Buying Intent Score (0–100)

| Signal | Initial points | Notes |
|---|---:|---|
| Direct demo or quotation enquiry | 40 | Strong explicit first-party buying signal |
| Explicitly reported downtime/maintenance problem | 25 | Must be based on an actual conversation/enquiry or reliable direct evidence |
| Requested technical or commercial discussion | 15 | Record when and through which channel it occurred |
| Verified relevant plant expansion/investment | 10 | Weak-to-medium proxy; does not itself prove buying intent |
| Recent engagement with OSWAR Teck | 10 | Use only engagement data collected and processed appropriately |
| **Total** | **100** | |

The weights are configurable and should be time-sensitive. Store the event date and source, and decay old intent signals after a configurable period. A public expansion announcement alone must not be described as a direct expression of buying intent. If no buying-intent evidence has been observed, store `unknown`/`not_observed` and explain why.

### C. Data Confidence Score (0–100)

Calculate confidence from the quality, recency and agreement of evidence for the underlying data. Example considerations:
- Official company website or official government record supports the claim.
- A reliable independent source corroborates it.
- Provider data is current and consistent with the company domain/identity.
- Multiple sources agree on company name, industry or location.
- The information is old, inferred, unverified or contradictory (lower confidence).

Confidence should ideally be field-level as well as record-level. Example: company domain can be verified while employee count or plant machinery remains unknown.

### D. Contact Relevance (separate from Company Fit)

Assess whether a person is plausibly relevant to the purchase based on current employer association, facility association, job title, department and seniority. Do not make this score a substitute for verifying the person's current role. Keep the evidence and date of the role association.

### Priority bands (initial operational guidance)

- **Priority A:** High company fit and observed high buying intent; move to sales review/approved outreach workflow.
- **Priority B:** High company fit but intent unknown/not observed; good prospect for later qualification.
- **Priority C:** Medium company fit with strong intent or an unusual use case; human review.
- **Priority D / Review:** Low fit, low confidence, contradictory evidence or insufficient proof of manufacturing activity.

Do not collapse fit, intent and confidence into one opaque score. The dashboard should show each separately and provide a short explanation of which factors increased or decreased the score. Sales outreach must still obey the separate consent, opt-out and contact-policy controls in the full project.

## 13.7 Deduplication and entity resolution

The system must maintain one canonical company/account when the same business is discovered through multiple sources, while retaining all source records.

Suggested matching order:
1. Strong official identifier where lawfully available (e.g. CIN for an Indian company).
2. Normalized website domain, after handling aliases/subdomains carefully.
3. Exact normalized legal name plus corroborating address/location.
4. Fuzzy name similarity and address/location as candidate evidence only.

For people, compare normalized email, normalized phone (including country code), name, employer and role recency. People can change employers; do not make email/name alone a permanent identity rule.

Use PostgreSQL `pg_trgm` as one possible tool for fuzzy text similarity. Official docs: [PostgreSQL pg_trgm](https://www.postgresql.org/docs/current/pgtrgm.html).

**Merge policy:**
- Strong exact matches may be linked automatically when the rule is explicit and safe.
- Fuzzy/ambiguous matches must be flagged for human review.
- Never merge two companies solely because their names look similar.
- Preserve original source IDs and raw source snapshots through a merge.
- Log merge/unmerge events for auditability.

## 13.8 Proposed data model for Problem 1

This is a conceptual model; names and column types will be finalized during database design.

| Entity/table | Purpose | Important fields/relationships |
|---|---|---|
| `accounts` | Canonical company records | Legal/trading name, normalized name, domain, CIN if available, industry, status, country/state/city |
| `facilities` | Plants/factories operated by an account | `account_id`, name, address, location, activity, facility evidence/status |
| `contacts` | Individual people | Name, normalized email/phone, current verification state, data provenance |
| `account_contacts` | Employment/role relationship | `account_id`, `contact_id`, optional `facility_id`, job title, department, seniority, current/former status, source and observed date |
| `discovery_campaigns` | Search campaign configuration | Geography, sector, sub-sector, filters, source selection, budget/limits, created_by, status |
| `campaign_accounts` | Accounts discovered in a campaign | Campaign/account links, discovery status, outcome and match state |
| `source_records` | Original records from each provider/source | Provider name, external record ID, raw payload where contract permits, retrieved_at, campaign reference |
| `evidence` | Support for claims about accounts/facilities/contacts | Entity reference, field/claim, value, source URL, excerpt, evidence type, confidence, retrieved_at, review status |
| `leads` | Sales prospect/qualification record | Account, qualification status, source/campaign, owner, next status; avoid creating duplicate accounts for every campaign |
| `lead_scores` | Score snapshots and explanations | Score type, value, component values, rule/model version, reason, scored_at |
| `contact_verifications` | Email/phone validation history | Contact, channel, provider, exact result/status, checked_at, evidence/provenance |
| `discovery_jobs` | Background processing lifecycle | Campaign, job type, provider, status, attempts, error, started_at, finished_at |
| `possible_duplicates` | Ambiguous matching candidates | Candidate record IDs, match evidence, similarity result, review status, reviewer |

Relationships:

```text
ACCOUNT 1 ---- many FACILITIES
ACCOUNT many ---- many CONTACTS (through ACCOUNT_CONTACTS)
CAMPAIGN many ---- many ACCOUNTS (through CAMPAIGN_ACCOUNTS)
ACCOUNT / FACILITY / CONTACT 1 ---- many EVIDENCE records
ACCOUNT / LEAD 1 ---- many LEAD_SCORE snapshots
CONTACT 1 ---- many CONTACT_VERIFICATIONS
CAMPAIGN 1 ---- many DISCOVERY_JOBS
```

Important data-model rules:
- `accounts` is the canonical CRM entity; provider records are not separate canonical accounts.
- Multiple sources may refer to one account. Store those records in `source_records` and connect evidence to the canonical entity.
- A company can have several plants; a contact can be linked to a company and, when known, a particular facility.
- A contact's company/role relationship can change. Track its source and observed/valid dates rather than overwriting history without trace.
- A discovered company may not yet be a sales opportunity. Keep discovery/qualification status distinct from active deal stage.
- Store score versions and reasons so the team can reproduce why a lead received a score.
- Store raw provider payloads only when provider terms permit. Otherwise store permitted fields, external ID, provenance and normalized results.

## 13.9 Proposed technology choices and boundaries

The following is a recommended starting stack for this module, not a globally finalized project stack. Reuse the same technologies across the full CRM where practical.

| Layer | Candidate | Why / responsibility |
|---|---|---|
| Frontend | Next.js + TypeScript | Campaign UI, tables, filters, prospect review and account pages |
| Backend/API | TypeScript service using Next.js Route Handlers initially | Validate requests, enforce permissions and expose CRM APIs |
| Database | PostgreSQL | Canonical CRM data and relational links |
| ORM | Prisma or Drizzle (choose one after schema/prototype comparison) | Typed database access and migrations |
| Background jobs | BullMQ with Redis, if Redis is selected | Run discovery, enrichment, verification and retryable tasks outside request handlers |
| AI extraction | LLM API with structured output + Zod validation | Extract structured facts and concise research summaries from retrieved sources |
| Company/people data | Apollo adapter | Search and enrich companies/contacts |
| Web research | Exa adapter | Discover webpages and retrieve relevant content |
| Email verification | Apollo or Hunter adapter | Verify candidate contact emails, subject to cost and coverage testing |
| Fuzzy matching | PostgreSQL `pg_trgm` | Surface possible duplicate names/records |

### Background worker architecture

A user action should create a campaign and enqueue jobs. A separate worker process handles provider calls and long-running work. Do not depend on a normal web request or serverless function remaining alive through a large discovery campaign.

```text
Next.js UI
   -> API validates campaign and permissions
   -> PostgreSQL saves campaign
   -> Queue receives discovery jobs
   -> Separate worker calls provider adapters
   -> Worker normalizes/enriches/verifies data
   -> PostgreSQL stores canonical records and evidence
   -> UI reads job progress and campaign results
```

BullMQ documentation:
- [BullMQ overview](https://docs.bullmq.io/)
- [Rate limiting](https://docs.bullmq.io/guide/rate-limiting)
- [Retrying failed jobs](https://docs.bullmq.io/guide/retrying-failing-jobs)

BullMQ supports retries, rate limiting and distributed workers. Its job delivery model can result in reprocessing after failures, so worker jobs must be idempotent. Use stable job IDs or idempotency keys and database uniqueness constraints to avoid duplicate accounts, contacts or provider charges. Respect each provider's own rate limits; a queue limiter does not replace provider-specific quotas.

### AI should not own deterministic business logic

Use ordinary code for:
- Provider pagination, rate limits and retries.
- Data normalization and exact matching.
- Duplicate merge policy.
- Score arithmetic and thresholds.
- Contact verification status mapping.
- Permission, consent and outreach gating.
- Database writes and audit events.

Use the LLM for:
- Extracting company/facility facts from retrieved text into a defined schema.
- Categorizing business descriptions when evidence is available.
- Summarizing why a company may fit the ICP.
- Identifying evidence gaps and conflicting statements.

Every LLM response must be schema-validated. The LLM must not invent facts or write directly to canonical CRM tables without backend validation. Store evidence URLs and the model/prompt/schema version used for extraction.

LangChain/LangGraph is not required merely to perform lead search, enrichment, deduplication or scoring. A conventional service + provider adapters + queue is simpler for Problem 1. Agent orchestration can be evaluated for the broader sales agent when multi-step sales actions are designed.

## 13.10 Provider adapter pattern

Keep external services behind interfaces so providers can be replaced without rewriting CRM logic.

Example conceptual interfaces:

```ts
interface CompanyDiscoveryProvider {
  searchCompanies(filters: CompanySearchFilters): Promise<CompanySearchResult[]>;
  enrichCompany(input: CompanyEnrichmentInput): Promise<EnrichedCompanyResult>;
}

interface ContactDiscoveryProvider {
  searchContacts(input: ContactSearchInput): Promise<ContactSearchResult[]>;
  enrichContact(input: ContactEnrichmentInput): Promise<EnrichedContactResult>;
}

interface WebResearchProvider {
  search(query: string): Promise<ResearchSearchResult[]>;
  getContent(urls: string[]): Promise<ResearchPage[]>;
}

interface ContactVerificationProvider {
  verifyEmail(email: string): Promise<EmailVerificationResult>;
}
```

These are illustrative TypeScript contracts, not copy-ready final types. Normalize provider-specific responses into internal DTOs. Keep API keys in server-side environment secrets; never expose provider keys to the browser. Log usage/cost and provider request IDs, but avoid logging unnecessary personal data.

## 13.11 MVP scope for Problem 1

Recommended first implementation:

1. Discovery campaigns with India + Steel/Automobile/Textile filters.
2. CSV/manual import so the pipeline can be tested even before provider contracts are finalized.
3. Apollo company search and people search integration behind adapters.
4. Exa-based public web research for company/facility evidence.
5. Company normalization and deduplication.
6. Company enrichment and plant/facility records where reliable evidence exists.
7. Decision-maker discovery after a company passes initial fit checks.
8. Contact enrichment and email verification only for shortlisted, role-relevant people.
9. Configurable fit, intent, confidence and contact-relevance outputs with explanations.
10. Human review for ambiguous duplicates, weak evidence and uncertain qualification.
11. Campaign status/progress and a Lead Intelligence results page.
12. Persist source provenance and audit changes.

Do not include automatic outbound calls/messages in Problem 1. Outreach belongs to later conversation/calling modules and must check consent, opt-out state and communication policy before it occurs.

## 13.12 MVP acceptance criteria

Problem 1 should not be considered complete just because it returns a list of names. The first implementation should satisfy these checks:

- A user can create a campaign for India and one of the three target industries.
- A campaign can process more than one source through adapters or accept a CSV/manual seed list.
- Each imported/discovered company retains its source and retrieval timestamp.
- A company with no evidence of manufacturing operations is not silently marked as a qualified high-fit prospect.
- A company can have multiple facilities and multiple associated contacts.
- Relevant contacts are searched only after or alongside company qualification and are linked to the correct account/facility where possible.
- The UI distinguishes verified, unverified, risky/accept-all, invalid and unknown contact information according to provider results.
- Duplicate candidates are detected; uncertain matches are reviewable and not silently merged.
- Fit, intent and confidence are separately visible, with score explanations and rule version.
- Unknown intent is not automatically treated as a confirmed negative signal.
- Provider errors, rate limits and partial failures do not corrupt existing CRM records or mark a job complete falsely.
- Retrying a job does not create duplicate accounts or duplicate contacts.
- Provider API keys remain server-side and provider usage/cost can be monitored.
- No outbound sales contact is initiated by this module.

## 13.13 Unresolved business questions — do not guess

The following information is still required from OSWAR Teck or the project owner before finalizing production qualification rules:

1. **Supported equipment:** Which machines are actually supported (e.g. motors, pumps, compressors, conveyors, CNC machines, rolling mills, textile spinning/weaving equipment)? These examples are not confirmed product capabilities.
2. **Data inputs and integration:** Does the product require existing sensors, PLC/SCADA data, IoT gateways, vibration/temperature/current sensors, manual data or specific protocols?
3. **Product constraints:** Deployment model, installation requirements, connectivity, plant IT/security requirements and excluded machinery.
4. **Customer scale:** Should small/medium plants qualify, or is there a minimum plant size, production capacity, equipment count or revenue threshold?
5. **Geographic service coverage:** Can OSWAR Teck serve every Indian state, or are there installation/support regions and language limitations?
6. **Buyer roles:** Which roles are actual champions, technical evaluators, budget owners and final approvers for OSWAR Teck's sales process?
7. **Data policy and budget:** What provider budget, lead volume, contact-enrichment limits and data-retention rules are acceptable?
8. **Outreach authorization:** What legal basis/consent and company policies apply to future calls, email and WhatsApp outreach? Lead discovery must not be treated as automatic permission to contact.

Until these are answered, keep product-compatibility scoring provisional, label assumptions, and send uncertain records to a review queue.

## 13.14 Research references for Problem 1

The following official provider/government/industry pages were reviewed while preparing this design. Confirm that they remain current before coding or purchasing services.

| Subject | Reference |
|---|---|
| Apollo company discovery | https://docs.apollo.io/reference/organization-search |
| Apollo people discovery | https://docs.apollo.io/reference/people-api-search |
| Apollo people search and enrichment workflow | https://docs.apollo.io/reference/people |
| Apollo people enrichment | https://docs.apollo.io/docs/enrich-people-data |
| Apollo company enrichment | https://docs.apollo.io/reference/organization-enrichment |
| Apollo pricing/credits | https://docs.apollo.io/docs/api-pricing |
| Apollo rate limits | https://docs.apollo.io/reference/rate-limits |
| Exa web search | https://exa.ai/docs/search/quickstart |
| Exa page contents extraction | https://exa.ai/docs/contents/quickstart |
| Hunter API | https://hunter.io/api-documentation |
| MCA company master details | https://www.mcacdm.nic.in/company-master-details.php |
| NIC-2008 code finder | https://www.mospi.gov.in/nic-2008-codefinder |
| NIC-2008 classification | https://mospi.gov.in/uploads/documents/publicDocuments/1760616645687-nic_2008_17apr09.pdf |
| Indian Steel Association member list | https://indsteel.org/our-members/ |
| ACMA member search | https://acma.in/member-search.php |
| ACMA membership criteria | https://www.acma.in/ordinary-members.php |
| PostgreSQL trigram matching | https://www.postgresql.org/docs/current/pgtrgm.html |
| BullMQ overview | https://docs.bullmq.io/ |
| BullMQ rate limiting | https://docs.bullmq.io/guide/rate-limiting |
| BullMQ retries | https://docs.bullmq.io/guide/retrying-failing-jobs |

---

# 14. Project-wide implementation guidance for coding agents

This section is intended for an AI coding agent or developer who receives this brief as context.

## 14.1 Understand the whole product before changing code

The product is one web portal: an Agentic CRM for OSWAR Teck's B2B sales of its AI-powered predictive maintenance system. It is not six unrelated apps and it is not only a chatbot. The six problem areas are:

1. Find and qualify leads.
2. Make and receive AI voice calls.
3. Manage every conversation across email, WhatsApp and web chat.
4. Follow up and book demos.
5. Close and grow accounts through quotes, approvals, orders, payments, delivery handoff, renewals and expansion.
6. Keep the pipeline current, detect stalled deals and forecast revenue by rep/region.

The default operating mode is the Autonomous Sales Agent, while an optional Sales Copilot/review mode should remain possible. Autonomous actions are permitted only within explicit company rules. Exceptions go to human staff.

## 14.2 Shared CRM is the source of truth

All modules must use shared canonical records for accounts, facilities, contacts, leads, deals, conversations, tasks, demos, quotes, orders, payments and audit events. Do not create isolated module-specific copies of the same customer. Keep stable IDs and explicit relationships between records.

Problem 1 outputs qualified accounts, facilities, contacts, provenance, verification results and qualification assessments. Later modules consume these records; they should not rediscover or recreate the same company unnecessarily.

## 14.3 Build in vertical slices and preserve integration contracts

Before implementing a feature, define:
- What user problem it solves.
- Which shared records it reads/writes.
- API request/response shape and validation.
- External services and failure behaviour.
- Permission and audit requirements.
- Empty, loading, partial, failed and success states.
- Tests and acceptance criteria.

Keep provider integrations replaceable. Use typed internal DTOs instead of spreading provider-specific response shapes through the frontend or database model.

## 14.4 Safety, correctness and audit rules

- Never invent product capabilities, prices, company facts, contact details or customer approvals.
- Never mark a provider action successful unless the provider response confirms it.
- Preserve evidence and data provenance for researched claims.
- Keep AI-generated suggestions distinct from verified facts and executed actions.
- Enforce role permissions, consent, opt-out, pricing limits and approval gates in backend services, not only in prompts or UI controls.
- Make background operations idempotent and safe to retry.
- Log material agent/system actions and changes for audit, while minimizing sensitive personal data in logs.
- Do not initiate outreach from lead discovery. The communication modules must independently check authorization and opt-out status.

## 14.5 Do not treat proposed technologies as locked without validation

The working implementation baseline for our custom portal is Next.js + TypeScript (frontend), NestJS (modular-monolith API), PostgreSQL (database), Drizzle (ORM), and Redis + BullMQ (background jobs). Apollo, Exa and Hunter are candidate external data-provider APIs, not the CRM or portal itself; validate their coverage, price, terms and access before committing. Inspect the repository and deployment constraints before adding dependencies. Record any material deviation in the decision log. Avoid adding large frameworks where a small typed service is sufficient.

## 14.6 Record decisions as the project progresses

Maintain a short decision log in this document or a separate `docs/decisions/` directory. For each material decision, record: decision, reason, alternatives considered, status (proposed/accepted/rejected), date and any consequence for the architecture. Update the brief when a decision is confirmed so future coding sessions use the latest source of truth.



---

# 15. Research-based architecture review — Problem 1: Find and qualify leads

**Research review date:** 26 December 2026  
**Scope:** Compare the proposed Lead Intelligence System with existing products, open-source CRM implementations, academic research, open-source entity-resolution tools and current provider/infrastructure documentation.

> **How to interpret this section:** This is a design review, not a claim that every provider or integration has been tested. Product capabilities and public API documentation are sourced. Fit for Indian steel, automobile and textile companies remains to be validated through a pilot. Recommendations are project-specific engineering judgments.

## 15.1 Executive conclusion

The existing Problem 1 plan is directionally correct. The main architecture should remain:

- Multiple sources for company discovery and research.
- A canonical CRM data model for companies/accounts, facilities, contacts and leads.
- Separate company fit, buying-intent and data-confidence assessments.
- Contact verification and source provenance.
- Deduplication with conservative merge rules.
- Background jobs for provider calls, enrichment and retries.
- Human review for ambiguous records.
- Provider adapters so data vendors can be changed without rewriting business logic.

The research suggests the following refinements:

1. **Do not build a general-purpose web-scraping agent as the primary discovery engine.** Use commercial APIs, industry directories and permitted public sources for candidate discovery. Use web search and LLM extraction to enrich and validate candidates.
2. **Treat Apollo as a candidate provider, not a proven India-wide source of truth.** Benchmark its coverage for the three target industries before committing to paid usage.
3. **Add a provider waterfall for selected enrichment fields.** Try a primary provider first and a fallback only when the field is missing or fails the required confidence threshold.
4. **Do not hard-code the earlier proposed scoring weights.** They were initial hypotheses. Product compatibility, supported machinery and service coverage are not yet known. Keep the scoring model configurable and evidence-based.
5. **Keep fit, intent, contact relevance and data reliability separate.** Do not make one opaque score hide important differences.
6. **Use deterministic matching and probabilistic/entity-resolution methods for deduplication.** `pg_trgm` is useful for generating candidates, but text similarity alone should not authorize record merges.
7. **Use a modular monolith and a dedicated background worker.** Avoid microservices for the MVP. A Next.js frontend with a NestJS API and BullMQ worker is a stronger long-term TypeScript design than putting all backend logic into Next.js route handlers.
8. **Build the CRM portal ourselves.** Twenty, Frappe CRM, Odoo and commercial CRM platforms may be studied as architectural references only; do not fork, white-label, embed or use them as the portal foundation.
9. **Start with transparent deterministic qualification.** Introduce supervised ML only after OSWAR Teck has enough reliable historical lead and sales outcomes.

## 15.2 Existing products and what they teach us

### Apollo — B2B company and people data provider

Apollo's API supports company and people search, enrichment, record management, and prospect engagement. Its People Search endpoint is designed to find net-new prospects and supports multiple filters, but it does **not** return email addresses or phone numbers. Those require a separate enrichment operation. The current documentation states that People Search consumes zero credits, while person enrichment can consume 1–9 credits depending on what data is returned and the enrichment options used. Company Search is documented at one credit per page, up to 100 results per page. Rate limits depend on plan and endpoint, and are shared at team level.

**Implication for OSWAR Teck:**
- Apollo can reduce the need to maintain our own contact database.
- Search and enrichment must be separate pipeline steps.
- Do not enrich every person immediately; first shortlist relevant companies and job roles, then enrich selected contacts.
- Track provider credits and rate limits in every campaign.
- Do not assume that its global scale claims establish good Indian coverage. Test company and contact coverage against a manually verified sample.

Official references:
- https://docs.apollo.io/reference/apollo-api
- https://docs.apollo.io/reference/people-api-search
- https://docs.apollo.io/docs/enrich-people-data
- https://docs.apollo.io/docs/api-pricing
- https://docs.apollo.io/reference/rate-limits

### Clay — enrichment waterfalls and orchestration

Clay's enrichment model allows multiple providers to be arranged in a priority sequence. The workflow can try one provider, then use a fallback if the requested field is not found. Clay also combines provider enrichment with AI-based web research.

**Implication for OSWAR Teck:**
- Implement a small internal waterfall for selected fields such as work email and phone.
- Save which provider produced each value, the verification result, the date and the source evidence.
- Do not call every provider for every record. Waterfalls should stop when an acceptable result is found.
- Clay is useful as a benchmark or manual prospecting tool, but it is not necessary as a core dependency of our custom CRM.

References:
- https://university.clay.com/docs/building-a-data-waterfall
- https://agent-docs.clay.com/clay-data-enrichment-how-it-works

### Exa — web discovery and page-content retrieval

Exa's Search API performs natural-language web search and returns ranked results with page content or highlights. It is suitable for researching a known company, discovering relevant pages, and finding evidence such as official plant pages, product pages, facility descriptions and announcements.

**Implication for OSWAR Teck:**
- Use Exa for targeted research around a candidate company or industry search.
- Store source URLs, retrieval timestamps and extracted supporting evidence.
- Do not treat a ranked search result as proof that every relevant company has been found.
- Compare Exa with another search API on a fixed benchmark rather than assuming one provider is universally superior.

References:
- https://exa.ai/docs/search/quickstart
- https://exa.ai/pricing/

### Existing CRM products

**Twenty** provides companies, people, opportunities, tasks, notes, custom objects, relations, views, workflows and AI-related CRM capabilities. Its documented stack includes TypeScript, NestJS, BullMQ, PostgreSQL and Redis, with a React frontend. This is strong evidence that the proposed TypeScript/PostgreSQL/Redis/BullMQ combination is a practical CRM architecture rather than an unusual choice.

However, Twenty's repository is mostly AGPLv3, with some MIT-licensed packages and certain commercially licensed files. Review the exact files, terms and deployment model before forking or modifying it for production. It may be appropriate to study its data model or build an application through supported interfaces, but do not assume every repository component is permissively licensed.

References:
- https://github.com/twentyhq/twenty
- https://github.com/twentyhq/twenty/blob/main/packages/twenty-docs/getting-started/core-concepts/data-model.mdx
- https://github.com/twentyhq/twenty/blob/main/LICENSE

**Frappe CRM** already supports lead/deal management, activity history, Kanban views and integrations including Twilio, Exotel, WhatsApp through an additional Frappe app, and ERPNext. This is especially relevant to an India-focused implementation because Exotel is an available integration option and ERPNext can extend the system into invoicing/accounting. Its technology stack is Frappe/Python and Vue, so adopting it means accepting a different application ecosystem from the proposed TypeScript stack.

References:
- https://github.com/frappe/crm
- https://github.com/frappe/whatsapp

**Odoo CRM** already supports lead creation from incoming email, duplicate lead merging, opportunity pipelines, interaction history, meetings, sales-team assignment and lead analytics. It is a mature alternative if the project needs a broader CRM/ERP foundation, but it may be heavier than required for a focused AI sales application.

Reference:
- https://github.com/odoo/odoo/blob/19.0/addons/crm/README.md

### Existing-product decision — research references only

**Decision for this project: build the CRM portal ourselves.** The products above are useful references for understanding mature CRM data models, interaction history, workflows, permissions and user experience. They are not candidates to be adopted as the application's foundation.

Do not fork, white-label, embed, deploy or depend on Twenty, Frappe CRM, Odoo, Salesforce, HubSpot or another packaged CRM product to deliver the OSWAR Teck portal. Implement our own frontend, backend, database schema, business workflows and CRM screens in our repository.

We may reuse general-purpose open-source frameworks and libraries (for example Next.js, NestJS, PostgreSQL, Drizzle, Redis and BullMQ), because these are building blocks rather than an existing CRM product. Approved third-party APIs may also be integrated for specific data or infrastructure capabilities, such as company/contact discovery, web search, email verification, telephony or messaging. These providers must remain behind replaceable adapters. If a provider API is not available, permitted or affordable, support CSV/manual import or another approved provider rather than substituting an external CRM platform.

Use the Twenty, Frappe CRM and Odoo repositories only to study design patterns and compare feature behaviour. Do not copy code without checking its licence and compatibility with the project's intended distribution.

Before implementing the first vertical slice, test our own flow: create an account, add multiple facilities and contacts, import/enrich a lead, show evidence and deterministic qualification reasons, and make the resulting records available to later sales-agent modules.

## 15.3 Industry-specific discovery sources for India

Generic B2B data sources should be complemented by industry-specific seed sources. Association directories can provide a useful starting list, but their membership is not a complete census of all manufacturers and is not proof of product fit.

Examples found during research:

- **Automobile components:** ACMA's member search exposes company, address and products manufactured. This is useful for identifying automotive component manufacturers and sub-industries. https://acma.in/member-search.php
- **Steel:** The Indian Steel Association publishes its members and states that its membership represents a large share of Indian crude steel capacity. It is a useful seed list for major steel producers, not a complete list of every rolling mill, foundry or processing unit. https://indsteel.org/our-members/
- **Cross-industry:** CII's member directory describes a network of more than 10,500 member organisations across private and public sectors. It can be used as a broad discovery source, with sector and manufacturing relevance verified separately. https://www.cii.in/MembersDirectory/

For textile manufacturers, identify appropriate textile associations, mill associations and public industrial directories during the provider pilot. Their availability, completeness, update frequency, and permitted access method must be verified individually.

Use a controlled taxonomy for industry and sub-industry normalization. India's NIC classification can help normalize official industrial activity labels, but company marketing descriptions should still be checked against actual manufacturing operations.

**Important:** MCA company master information can help validate legal-entity identity where access and permitted use allow. It does not by itself prove that a company operates a particular manufacturing plant, uses specific machinery, or has a relevant decision-maker. Do not assume that a public company lookup page is an unrestricted bulk-data API.

## 15.4 Why APIs plus targeted web research are better than an autonomous scraper

The proposed system should not rely on a general-purpose browser agent to enumerate thousands of companies from arbitrary websites.

The 2025 WebLists research benchmark studied structured extraction from complex interactive websites. It reported low recall for general search/agent approaches on its benchmark and higher recall for a specialized approach that learned repeatable extraction from page structure. The benchmark is not a universal measurement of every web agent or website, but it demonstrates that answering a question about a page is very different from extracting a complete, accurate table from a site.

**Design implication:**
- Prefer documented APIs and structured directories for bulk discovery.
- For approved websites with repeatable layouts, use targeted extraction and validate the output.
- Use LLMs to classify sub-industry, summarize pages and extract structured facts with citations/evidence.
- Require evidence URLs and retrieved timestamps for material claims.
- Validate LLM output against a schema and business rules.
- Never allow the LLM to invent a company, facility, contact or machine capability.

Research reference:
- WebLists: https://arxiv.org/abs/2504.12682

## 15.5 Revised lead qualification model

The earlier numerical weights (for example, industry 20%, manufacturing 25%, machinery intensity 25%, and so on) were discussion placeholders. They must **not** be treated as calibrated values or hard-coded until the company's supported machines, ideal customer profile and sales outcomes are known.

Use four distinct dimensions:

### A. Company fit

Evaluate whether the company is a plausible buyer based on evidence:
- Is it an actual manufacturer/operator, not merely a trader, distributor or reseller?
- Does it operate facilities in India?
- Does its sub-industry contain relevant industrial processes?
- Is there evidence of machinery-intensive, continuous or downtime-sensitive operations?
- Are facility count, production scale, equipment complexity or process criticality known?
- Are its machines and data sources compatible with OSWAR Teck's actual product capabilities?
- Is the company within OSWAR Teck's service and implementation coverage?

The supported-machinery/product-capability check should be a configurable gate. Its exact rules cannot be set until OSWAR Teck supplies product documentation.

### B. Buying intent / timing signals

Keep demonstrated buying intent separate from industry fit. Strong signals include:
- Inbound demo or quotation request.
- Direct question about pricing, implementation or technical compatibility.
- Explicitly stated maintenance, downtime or reliability challenge.
- Request for a pilot or technical discussion.

Public news about plant expansion, hiring or investment may be a **timing signal**, not proof that the company intends to buy OSWAR Teck's product.

If no buying signal is known, store intent as `unknown` or `not_observed`; do not silently interpret missing data as a confirmed zero or negative intent.

### C. Contact relevance

Score the contact separately from the company:
- Role relevance to maintenance, reliability, plant operations or engineering.
- Influence over technical evaluation or budget.
- Association with the relevant plant/facility.
- Current employment confidence.
- Contact-data verification status.

A high-fit company with no identified contact remains a useful account prospect. A contact with a matching job title but no reliable company/facility association should not be treated as a verified decision-maker.

### D. Data confidence and freshness

Track confidence at field level, not only at whole-record level. For each material fact, retain:
- Value and normalized value.
- Source/provider or source URL.
- Evidence excerpt or source note, where appropriate.
- Retrieval time and last-verified time.
- Verification method/status.
- Confidence or review status.

A company's legal name may be reliable while its plant count is uncertain. Do not let one verified field make every other field appear verified.

### Recommended initial qualification output

Use explainable tiers and reasons before introducing arbitrary numerical scores:

- `qualified`: evidence supports the company and product-fit criteria.
- `needs_review`: potentially relevant, but material facts or identity matches are uncertain.
- `not_fit`: clear disqualifying reason, such as no manufacturing operations or incompatible product use case.
- `incomplete`: insufficient information to decide.

A configurable numeric score can be added to help sort records, but it must include its scoring version and reason breakdown. Do not collapse fit, intent, contact relevance and confidence into a single unexplainable number.

## 15.6 What academic research says about lead scoring

The research supports a staged approach rather than immediately training a model.

- **Industrial sales lead conversion modeling:** A study proposed a qualitative model using 16 observable lead characteristics as proxies for purchase determinants. It is relevant to industrial selling, but the paper itself notes that the model had not yet been formally field-validated. This supports considering firmographic and operational factors, but does not justify copying its weights into OSWAR Teck's scoring system.
- **B2B predictive sales modeling:** A 2020 study proposed a machine-learning workflow that trained probabilistic models on historical B2B sales opportunity data, enriched the features and evaluated predictions against salesperson judgments. Its central lesson is that predictive scoring depends on historical CRM outcome data and validation.
- **B2B lead scoring with CRM data:** A 2025 case study described a model developed from real lead records from 2020–2024 and compared multiple classifiers, with Gradient Boosting performing best in that particular dataset. Results from one software company's CRM cannot be assumed to generalize to Indian manufacturing sales.
- **PRISM, published 25 March 2026:** This research proposes a two-stage method: first group structurally similar B2B leads, then rank leads within those groups. It reports improved conversion prioritization using a large dataset from 40 inside-sales companies across three B2B service industries. The paper's sectors and context differ from OSWAR Teck's manufacturing market, so its reported uplift is not a forecast for our project.

**Project implication:**
1. Start with documented, configurable rules and human-reviewed assessments.
2. Log every score, reason, model/rule version and final sales outcome.
3. Collect accepted/rejected, contacted/not contacted, demo, proposal, won/lost and time-to-conversion outcomes.
4. After enough representative and reliable labels exist, evaluate supervised models such as logistic regression and gradient boosting.
5. Evaluate by time-based holdout, industry segment, precision at the top of the ranked list, recall, PR-AUC where class imbalance matters, calibration and the business cost of false positives.
6. Consider cluster-specific or segment-specific models only when the data volume supports them.

Do not train a conversion model on unlabelled company records and call its output purchase intent.

Research references:
- Industrial sales lead conversion modeling: https://www.emerald.com/mip/article-abstract/29/2/178/295097/Industrial-sales-lead-conversion-modeling
- A Generalized Flow for B2B Sales Predictive Modeling: https://www.mdpi.com/2571-9394/2/3/15
- The relevance of lead prioritization: https://pubmed.ncbi.nlm.nih.gov/40124096/
- Profiling before scoring: https://doi.org/10.1080/08853134.2026.2633231

## 15.7 Deduplication and entity resolution — recommended design

The prior plan to use exact identifiers, domain matching, normalized names and PostgreSQL `pg_trgm` is a sound starting point, but should be implemented as a staged entity-resolution process.

The classical Fellegi–Sunter record-linkage framework distinguishes three outcomes: match, non-match and possible match/review. Modern probabilistic linkage systems build on this idea. This is preferable to forcing every pair into a binary decision.

Recommended stages:

1. **Normalize:** company suffixes, punctuation, whitespace, domain URLs, addresses, phone numbers and identifiers.
2. **Exact matching:** reliable identifiers such as verified official company identifiers and canonical domains.
3. **Candidate generation/blocking:** restrict comparisons to plausible pairs using domain, geography, name tokens and PostgreSQL trigram similarity.
4. **Pair comparison:** compare name, domain, address, identifier, phone and other fields. Use field-specific comparison logic.
5. **Decision:** auto-link only very high-confidence pairs with strong supporting identifiers; reject clear non-matches; send ambiguous candidates to human review.
6. **Audit and reversibility:** retain the match decision, features/evidence, timestamp, reviewer and merge history. Never destroy source records when consolidating them.

`pg_trgm` supports trigram-based similarity and GiST/GIN index support. It is useful for finding candidate pairs, not sufficient by itself to determine legal-entity identity.

If the duplicate problem becomes more complex, evaluate:
- **Splink:** open-source probabilistic record linkage based on Fellegi–Sunter, supports multiple SQL backends and is used in government data-linkage projects.
- **Dedupe:** open-source Python library for machine-learning-based fuzzy matching and entity resolution; it can learn matching rules from human-labelled examples.

For the MVP, exact matching plus candidate generation with `pg_trgm` and a review queue should be enough. Do not add Spark, a separate ML deduplication service or complex clustering until actual record volumes and error rates justify it.

References:
- Fellegi and Sunter, “A Theory for Record Linkage” (1969): https://www.cs.cornell.edu/~shmat/courses/cs6434/fellegi-sunter.pdf
- Entity resolution review: https://pmc.ncbi.nlm.nih.gov/articles/PMC11636688/
- PostgreSQL `pg_trgm`: https://www.postgresql.org/docs/current/pgtrgm.html
- Splink: https://github.com/moj-analytical-services/splink
- Dedupe: https://github.com/dedupeio/dedupe

## 15.8 Revised backend and infrastructure architecture

The original proposal of Next.js, TypeScript, PostgreSQL, Redis and BullMQ is reasonable. The main change is to separate the user-facing web application from long-running backend jobs and provider integrations.

### Recommended architecture if building a custom application

```text
Next.js frontend
  - Discovery campaign UI
  - Prospect/account/contact views
  - Qualification and review queue
  - Progress and result dashboards
          |
          v
NestJS API (modular monolith)
  - Campaign module
  - Company/account module
  - Facility/contact module
  - Provider integration module
  - Enrichment module
  - Qualification module
  - Deduplication module
  - Audit module
          |
          +------ PostgreSQL (canonical CRM data)
          |
          +------ Redis / BullMQ (job queue)
                          |
                          v
                    Worker process
                      - company discovery
                      - company enrichment
                      - contact search
                      - contact enrichment
                      - email verification
                      - evidence extraction
                      - deduplication
                      - qualification
                          |
                          v
                    External providers
                    Apollo / Exa / Hunter /
                    approved directories
```

### Why these technologies?

**Next.js:** Good for the CRM user interface, server-rendered pages and frontend routing. Its Route Handlers are useful for HTTP requests and lightweight API/BFF functions. They should not be the only place for long-running discovery logic.

**NestJS:** A dedicated TypeScript backend gives clearer module boundaries, dependency injection, validation, provider adapters and service-level testing. It is a practical choice for the growing multi-module CRM. A plain Node.js backend or Next.js full-stack implementation can still work for a small prototype, but the business logic should remain modular and independent from UI code.

**PostgreSQL:** The system has strongly related entities—accounts, facilities, contacts, campaigns, leads, evidence, scores and future opportunities. Relational constraints and transactions are valuable. JSONB can retain selected provider metadata without making the whole database schema provider-specific.

**Redis + BullMQ:** Discovery and enrichment are asynchronous, can hit rate limits, and need retries and progress tracking. BullMQ provides queue/worker primitives, delayed jobs, retries, priorities and rate limiting. Keep a separate worker process; a request handler should enqueue work and return a campaign/job identifier.

**LLM + structured output + Zod:** Use the LLM for bounded research tasks such as classifying a company's sub-industry or extracting facility facts from retrieved pages. Require structured output, validate it with Zod and store evidence. The LLM should not calculate or approve commercial decisions, merge companies, or invent contacts. The scoring and merge rules belong in deterministic backend code.

**ORM:** Prisma or Drizzle are both reasonable. Choose one based on the wider codebase and developer familiarity. PostgreSQL extensions and specialized matching queries may need explicit SQL migrations/queries whichever ORM is selected. Do not make the ORM choice a blocker for the architecture.

### BullMQ versus Temporal

- **BullMQ:** Good fit for discrete discovery/enrichment jobs, retries, rate limits and queue-based worker processing.
- **Temporal:** Better suited to durable multi-step workflows that can wait for days, pause for human input, recover progress after worker failures, and resume from recorded workflow history.

For Problem 1, use BullMQ. Re-evaluate Temporal when the full sales lifecycle requires durable workflows spanning calls, customer responses, approvals, quotes and long waits. Do not deploy both in the first version without a real need.

References:
- Next.js Route Handlers: https://nextjs.org/docs/app/getting-started/route-handlers
- Vercel Functions duration and limits: https://vercel.com/docs/functions/configuring-functions
- Vercel background worker options: https://changelog.vercel.com/kb/guide/background-workers-on-vercel
- BullMQ introduction: https://docs.bullmq.io/guide/introduction
- BullMQ rate limiting: https://docs.bullmq.io/guide/rate-limiting
- Temporal durable execution: https://docs.temporal.io/durable-execution

### Deployment implication

If using Vercel for the Next.js frontend, run BullMQ workers in a separate long-running container/service with access to Redis and PostgreSQL. Do not assume a request-scoped serverless function is a persistent worker. Vercel has added background/workflow options, but their current availability and limits differ by feature and plan; compare those options with a dedicated worker before deployment.

## 15.9 Recommended data model refinements

Keep the original entities, with these clarifications:

- `accounts`: canonical company/legal organization record.
- `facilities`: plants/sites owned or operated by an account.
- `contacts`: individual professionals.
- `account_contacts`: relationship between a contact and a company, including job title, current/employment status and date range where known.
- `facility_contacts`: optional relationship between a contact and a particular plant.
- `discovery_campaigns`: target filters, industry, geography, source configuration, limits and status.
- `provider_records`: provider name, provider record ID, campaign/job reference, selected raw/normalized payload and retrieval timestamp.
- `evidence`: field/fact, value, source URL/provider, retrieved time, excerpt/reference, extraction method and review status.
- `leads`: prospect/qualification records that link to an account and optionally a facility/contact/campaign.
- `lead_assessments`: versioned fit, intent, contact relevance and data-confidence outputs, with reason codes.
- `contact_verifications`: provider, field (email/phone), result, checked time and verification metadata.
- `discovery_jobs`: job status, attempt count, provider, error category, progress and timestamps.

Keep `opportunities` separate from `leads`. A lead is a candidate to qualify or engage; an opportunity represents an actual sales deal once there is a meaningful potential transaction. Avoid creating multiple canonical company records because the same company appeared in several campaigns or providers.

## 15.10 India-specific data-provider validation pilot

The highest unresolved technical risk is not the framework. It is whether the data providers can find the right Indian industrial companies and decision-makers at an acceptable quality and cost.

Run a small benchmark before purchasing substantial credits.

### Suggested pilot design

1. Create a manually verified reference set of approximately 30–50 companies in each target industry (steel, automobile components/OEM manufacturing, and textiles). Include a mix of states and company sizes, without assuming that employee count alone is the right measure.
2. Search the same ICP independently using Apollo, Exa/web research and available industry directories.
3. Record which reference companies each source finds, which additional candidates it discovers and how many are genuine manufacturers.
4. Enrich a controlled sample of relevant decision-makers.
5. Verify work emails and phone information using the candidate providers.
6. Have a human review a sample of company, facility, contact and role claims.
7. Record actual credits, API costs, latency, duplicate rates and failed requests.

### Metrics to compare

| Metric | Meaning |
|---|---|
| Company precision | Share of discovered companies that genuinely match the ICP |
| Reference-set recall | Share of manually verified reference companies found by the provider/workflow |
| Manufacturing confirmation rate | Share with evidence of actual manufacturing operations |
| Facility evidence rate | Share with at least one credible plant/facility source |
| Decision-maker discovery rate | Share of suitable accounts with at least one relevant current contact |
| Verified email rate | Share of enriched emails that pass the defined verification policy |
| Phone availability/quality | Share with usable phone data and the outcome of any permitted validation |
| Duplicate rate | Share of raw records that resolve to an existing canonical entity |
| Cost per qualified account | Total provider cost divided by qualified accounts |
| Cost per usable contact | Total contact-data cost divided by usable verified contacts |
| Freshness/error rate | Share of important records stale or materially incorrect |

Do not compare providers only by the number of records returned. A provider that returns many traders, irrelevant companies or outdated contacts may have worse value than a smaller but more relevant source.

Use a gold/reference set and human adjudication. This pilot is the evidence needed to decide whether Apollo is primary, whether Exa is worth the cost, and whether a fallback provider is required.

## 15.11 Revised Problem 1 MVP acceptance criteria

The first implementation should be considered complete only when it can:

1. Create a discovery campaign for India and one of the three confirmed industries.
2. Start a background discovery job and expose status/progress to the UI.
3. Import candidates from at least one real or sandboxed data provider and from CSV.
4. Store provider/source provenance and retrieval timestamps.
5. Enrich company details and identify relevant contact candidates.
6. Verify available contact fields and record the provider result without treating unknown as verified.
7. Detect exact duplicates and surface ambiguous possible duplicates for review.
8. Produce a transparent qualification result with reason codes and evidence.
9. Preserve fit, intent, contact relevance and confidence as separate dimensions.
10. Save canonical account, facility, contact and lead records without making duplicate companies.
11. Resume/retry failed provider jobs safely without duplicating records or charges where avoidable.
12. Show discovered, qualified, incomplete, rejected, duplicate-review and failed records in the dashboard.
13. Keep all outbound contact actions outside this module; discovery must not automatically initiate outreach.

## 15.12 Final recommendations and decision status

| Area | Recommendation | Status |
|---|---|---|
| Target market | India: steel, automobile, textile | Confirmed by project discussion |
| Company/contact discovery order | Company first, then facilities and relevant contacts | Recommended |
| Primary data provider | Pilot Apollo first | Proposed; must test India coverage |
| Web research | Pilot Exa for targeted research; compare with one alternative if useful | Proposed |
| Industry seeds | ACMA, Indian Steel Association, CII and relevant textile directories | Proposed; check access terms and completeness |
| Contact fallback | Build provider adapter/waterfall; test Hunter against Apollo | Proposed |
| Scoring | Rule-based, configurable and explainable; do not lock arbitrary weights | Recommended |
| Intent | Unknown until observed; separate direct intent from public timing signals | Recommended |
| Contact relevance | Separate from account fit | Recommended |
| Deduplication | Exact identifiers + blocking + fuzzy candidates + review | Recommended |
| Database | PostgreSQL | Recommended |
| Queue | Redis + BullMQ for Problem 1 | Recommended |
| API backend | NestJS modular monolith | Working baseline for the custom-built portal |
| Frontend | Next.js + TypeScript | Working baseline for the custom-built portal |
| CRM foundation | Build our own portal and CRM modules; existing CRM products are reference-only | Confirmed project constraint |
| Machine-learning scoring | Defer until reliable historical outcomes exist | Defer |
| Microservices | Do not use for the MVP | Defer/reject for current scale |

## 15.13 Open decisions that must not be invented by the coding agent

- Which machines and assets OSWAR Teck's product actually supports.
- What sensor/data inputs and protocols it requires.
- Whether product deployment requires OSWAR hardware or can use existing industrial sensors/PLCs/SCADA data.
- Which industries and sub-industries are commercially preferred based on actual product fit.
- Whether the target includes only large plants or also medium-sized facilities.
- Which states/regions OSWAR Teck can currently service.
- Provider budget, API keys, licence rights and acceptable data-retention terms.
- Whether the company has an existing CRM, product catalogue, account list or historical win/loss data.
- Exact frontend/backend hosting topology and repository conventions for our custom-built portal.
- Hosting constraints, expected scale, and whether a persistent worker can be deployed.

## 15.14 Research references

### Product and API documentation

- [Apollo API overview](https://docs.apollo.io/reference/apollo-api)
- [Apollo People Search](https://docs.apollo.io/reference/people-api-search)
- [Apollo people enrichment](https://docs.apollo.io/docs/enrich-people-data)
- [Apollo API credits](https://docs.apollo.io/docs/api-pricing)
- [Apollo rate limits](https://docs.apollo.io/reference/rate-limits)
- [Exa Search API](https://exa.ai/docs/search/quickstart)
- [Exa pricing](https://exa.ai/pricing/)
- [Hunter API](https://hunter.io/api-documentation)
- [Clay enrichment waterfalls](https://university.clay.com/docs/building-a-data-waterfall)

### CRM and open-source repositories

- [Twenty CRM](https://github.com/twentyhq/twenty)
- [Twenty data model documentation](https://github.com/twentyhq/twenty/blob/main/packages/twenty-docs/getting-started/core-concepts/data-model.mdx)
- [Twenty license](https://github.com/twentyhq/twenty/blob/main/LICENSE)
- [Frappe CRM](https://github.com/frappe/crm)
- [Frappe WhatsApp integration](https://github.com/frappe/whatsapp)
- [Odoo CRM README](https://github.com/odoo/odoo/blob/19.0/addons/crm/README.md)
- [Splink](https://github.com/moj-analytical-services/splink)
- [Dedupe](https://github.com/dedupeio/dedupe)

### Academic research

- [Fellegi and Sunter — A Theory for Record Linkage (1969)](https://www.cs.cornell.edu/~shmat/courses/cs6434/fellegi-sunter.pdf)
- [Almost all of entity resolution — review article](https://pmc.ncbi.nlm.nih.gov/articles/PMC11636688/)
- [WebLists — structured extraction from interactive websites (2025)](https://arxiv.org/abs/2504.12682)
- [Industrial sales lead conversion modeling](https://www.emerald.com/mip/article-abstract/29/2/178/295097/Industrial-sales-lead-conversion-modeling)
- [A Generalized Flow for B2B Sales Predictive Modeling (2020)](https://www.mdpi.com/2571-9394/2/3/15)
- [The relevance of lead prioritization: a B2B lead scoring model based on machine learning](https://pubmed.ncbi.nlm.nih.gov/40124096/)
- [Profiling before scoring: a two-stage predictive model for B2B lead prioritization (published 25 March 2026)](https://doi.org/10.1080/08853134.2026.2633231)

### Database, queues and runtime documentation

- [PostgreSQL pg_trgm](https://www.postgresql.org/docs/current/pgtrgm.html)
- [BullMQ introduction](https://docs.bullmq.io/guide/introduction)
- [BullMQ rate limiting](https://docs.bullmq.io/guide/rate-limiting)
- [Temporal durable execution](https://docs.temporal.io/durable-execution)
- [Next.js Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers)
- [Vercel function duration](https://vercel.com/docs/functions/configuring-functions)
- [Vercel background worker options](https://changelog.vercel.com/kb/guide/background-workers-on-vercel)

### Indian industry discovery sources

- [ACMA member search](https://acma.in/member-search.php)
- [Indian Steel Association members](https://indsteel.org/our-members/)
- [CII member directory](https://www.cii.in/MembersDirectory/)

---

# 16. Coding-agent instructions after the research review

When an AI coding agent starts implementation:

1. Read the full project brief, custom-build constraint and this research review before changing files.
2. Inspect the repository, package manager and deployment target before installing dependencies or changing the agreed architecture.
3. Build the OSWAR Teck web portal and CRM modules in our own codebase. The working baseline is Next.js + TypeScript frontend, NestJS modular-monolith backend, PostgreSQL, Drizzle and Redis/BullMQ workers. Record any justified deviation before making it.
4. Do not fork, white-label, embed or use Twenty, Frappe CRM, Odoo or another packaged CRM product as the portal foundation. They are research references only. General-purpose frameworks/libraries and approved replaceable provider APIs are allowed.
5. Do not hard-code the provisional scoring weights from earlier discussions. Implement configurable deterministic rules and reason codes; keep unknown values explicit.
6. Do not invent OSWAR Teck product capabilities, supported machinery, data protocols, pricing, customer references or geographic service coverage.
7. Implement provider adapters and persist provider provenance, timestamps, verification statuses and error information.
8. Avoid bulk enrichment until companies have passed initial qualification and contacts have been shortlisted.
9. Treat web/LLM research as untrusted input. Validate all structured data and retain evidence links for material claims.
10. Use exact identifiers and conservative matching. Fuzzy similarity should create candidate matches, not silently merge companies.
11. Make queue jobs idempotent and safe to retry. A failed provider request must not create duplicate accounts or duplicate side effects.
12. Keep discovery separate from outreach. Problem 1 must not automatically call, email or message a prospect.
13. Add tests for false matches, missing data, provider timeouts, rate limits, retries, duplicate imports, unknown intent and low-confidence evidence.
14. Update this project brief and its decision log whenever an implementation choice is accepted, rejected or changed.

## 15.15 Data protection and commercial-contact boundary

Problem 1 discovers and stores company and professional contact information. The fact that a work email or phone number appears in a provider or on a public page does not automatically mean every form of promotional outreach is authorized.

Design implications:
- Keep **data discovery** separate from **outreach authorization**.
- Record the source, collection date, provider terms/permissions and intended purpose for personal/contact data.
- Store only the fields needed for the sales purpose and define retention/refresh policies.
- Provide a way to record suppression, opt-out and do-not-contact status. Later communication modules must check these controls before contacting anyone.
- Do not infer consent from a public listing or from an email being technically deliverable.
- Review provider data-use terms and relevant Indian privacy/telecom requirements before production outreach.

India's DPDP Rules, 2025 were notified by the Government of India in November 2025. The Government's summary highlights principles including consent and transparency, purpose limitation, data minimisation, accuracy, storage limitation, security safeguards and accountability. TRAI's current advice to senders describes registration requirements for commercial communications, including registered headers and consent registration. The exact applicability and implementation requirements should be reviewed by qualified counsel and the chosen telecom/provider partners; this document is an engineering design note, not legal advice.

References:
- https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190014&lang=1&reg=3
- https://www.trai.gov.in/advice-to-senders
- https://www.trai.gov.in/advice-to-telemarketers


---

# 17. Authoritative project constraint and delivery strategy

**This section records decisions confirmed after the research review. If any earlier section sounds inconsistent with this section, follow Section 17.**

## 17.1 Custom-built portal — mandatory constraint

OSWAR Teck's web portal and CRM application must be built by us in our own codebase.

- Do not use an existing CRM product as the portal foundation.
- Do not fork, white-label, embed or deploy Twenty, Frappe CRM, Odoo, Salesforce, HubSpot or a similar packaged CRM as the delivered portal.
- Do not make the product dependent on another CRM's hosted user interface or database.
- Build our own frontend screens, backend services, database schema, CRM entities, workflows, dashboard, roles and agent-facing APIs.
- Existing CRM repositories may be read as architectural references only. Their code must not be copied unless the licence is checked and reuse is explicitly approved.

**Allowed building blocks:** General-purpose frameworks, libraries, databases, queues, cloud infrastructure and developer tools may be used. The working baseline is:

| Layer | Working choice | Role |
|---|---|---|
| Frontend | Next.js + TypeScript | The custom OSWAR Teck web portal |
| Backend | NestJS modular monolith | Custom APIs and business logic |
| Database | PostgreSQL | Shared system of record |
| ORM | Drizzle | Typed database access and migrations |
| Background jobs | Redis + BullMQ | Discovery, enrichment, retries and scheduled jobs |
| AI extraction | LLM API with structured output + Zod validation | Bounded research/extraction only |
| Lead sources | Candidate APIs such as Apollo and Exa, plus approved directories and CSV/manual import | External data inputs, not the CRM application |

Approved third-party APIs are allowed for specific capabilities (for example company/contact data, search, email verification or later communication channels), subject to budget, provider terms, data rights and OSWAR Teck approval. These must be isolated behind adapters and must not own the portal's canonical CRM records. If an external provider cannot be used, the system should support CSV/manual import or a replaceable alternative.

## 17.2 Agreed development method — research one problem, build it, research the next

The agreed working method is **incremental, problem-by-problem development**:

1. Research and refine one of the six responsibilities before coding it.
2. Agree on that problem's scope, user workflow, data inputs/outputs, architecture, acceptance criteria and unresolved assumptions.
3. Implement that responsibility as a working module in the shared custom portal.
4. Test it, document decisions and update this master brief.
5. While that module is being implemented or stabilized, research the next responsibility in parallel.
6. Before beginning the next implementation, check the new design against the shared data model and module contracts already established.
7. Repeat until all six responsibilities are implemented and integrated, then perform end-to-end testing across the complete sales lifecycle.

This is a good approach because it delivers working software early, gives us feedback from actual implementation, and avoids researching every feature in detail before receiving any technical feedback. It also prevents the project from becoming six disconnected mini-applications.

### Important condition: establish shared foundations first

Before or at the start of Problem 1 implementation, agree on a small set of cross-project foundations:

- Canonical `Account/Company`, `Facility`, `Contact`, `Lead` and `Source/Evidence` entities.
- Stable IDs, timestamps, ownership, provenance and audit conventions.
- Shared API/error response conventions and validation strategy.
- Provider-adapter interface and background-job conventions.
- Module boundaries and the rule that all modules read/write through backend services, not directly from the frontend.
- A lightweight integration contract for later `Conversation`, `Activity`, `Task`, `Deal/Opportunity`, `Quote` and `Order` modules.

Do not build all six modules up front. Define only the minimum shared entities and extension points needed to avoid future breaking redesigns. Implement each later module when its problem has been researched and approved.

### Build vertical slices, not isolated infrastructure

For Problem 1, deliver an end-to-end path such as:

`Create campaign → run discovery job → normalize company → enrich evidence → identify contacts → deduplicate → deterministic qualification → human review → save to CRM → display in dashboard`.

A vertical slice should work with a mock/fixture provider first, then with one approved real provider when credentials and terms are available. Do not wait until every provider integration is ready before testing the workflow.

## 17.3 Problem 1 — what we will implement now

The current implementation scope is a useful, testable Lead Intelligence MVP for the confirmed initial ICP:

- Geography: India.
- Industries: steel, automobile and textile manufacturing.
- Discovery target: both companies and decision-makers.
- Discovery order: company first; then relevant facilities; then associated decision-makers.

### Build now (MVP)

1. **Discovery campaign UI:** Create campaigns with geography, industry/sub-industry, location, source and result-limit filters.
2. **Company discovery:** Implement provider adapters and CSV/manual import. Start with one provider integration or a mock provider; pilot Apollo and Exa before broad paid usage.
3. **Industry seeds:** Support approved association/directories as seed inputs. Do not assume any directory is complete or unrestricted for scraping.
4. **Company normalization:** Standardize names, domains, legal identifiers where available, addresses, industry and sub-industry labels.
5. **Targeted enrichment:** Research shortlisted companies and store facility/manufacturing facts with source URLs, retrieval timestamps and evidence snippets.
6. **Facility records:** Model multiple plants/facilities under one company where evidence supports them.
7. **Decision-maker discovery:** Search for relevant roles such as plant manager, maintenance/reliability head, engineering manager, production/operations head and procurement stakeholders. Keep job-title/role relevance separate from company fit.
8. **Contact enrichment and verification:** Use approved providers only after company/contact shortlisting. Store provider, verification status, verification date and uncertainty. Do not treat unknown or catch-all email results as confirmed valid.
9. **Provider waterfall:** Add a replaceable, configurable fallback for selected fields where justified. Stop when an acceptable result is found; do not call every provider for every record.
10. **Deduplication:** Exact identifier/domain matching first; candidate generation with PostgreSQL `pg_trgm`; conservative match decisions; human review for ambiguous cases. No automatic merge from fuzzy name similarity alone.
11. **Deterministic qualification:** Implement configurable, explainable rules and reason codes for Company Fit, Buying Intent, Contact Relevance and Data Confidence. Keep unknown distinct from zero. Do not use an ML model in the MVP.
12. **Evidence and provenance:** Preserve where material facts came from, when they were retrieved, and whether they are verified, inferred or unknown.
13. **Review queue:** Show incomplete, low-confidence, conflicting and possible-duplicate records for human review.
14. **Background jobs:** Use BullMQ workers for provider calls, enrichment, verification, retries and progress. Make jobs idempotent and rate-limit-aware.
15. **CRM persistence:** Save canonical accounts, facilities, contacts, leads, source records and qualification assessments into our PostgreSQL database.
16. **Lead Intelligence UI:** Show campaigns, progress, source coverage, discovered companies, contacts, evidence, scores, review status and failures.
17. **Tests and observability:** Test duplicate imports, missing fields, invalid provider responses, rate limits, timeouts, retries, unknown scores, false matches and partial job failures.

### Explicitly not part of Problem 1 MVP

- Automatically calling, emailing or messaging a discovered contact.
- Treating a public listing or deliverable email as outreach consent.
- An autonomous browser agent tasked with finding every company on the internet.
- An in-house global company/contact database.
- A machine-learning conversion model without suitable historical OSWAR Teck outcomes.
- Complex probabilistic entity-resolution infrastructure before simpler matching is measured and found insufficient.
- Microservices or a separate deployment for every module.
- Implementing the complete conversation, voice, scheduling, quotation, order and revenue modules before their own problem discussions.

## 17.4 Deterministic scoring now; machine learning later

The MVP will use deterministic, configurable backend rules. The earlier example weights are illustrative only and must not be hard-coded as validated business truth.

Maintain separate assessments:

- **Company Fit:** Is the manufacturing company/facility a plausible fit for the actual OSWAR product?
- **Buying Intent:** What real buying signals have been observed? If there is no evidence, store `unknown` rather than inventing a numeric zero.
- **Contact Relevance:** Does the discovered person have a relevant role and relationship to the company/facility?
- **Data Confidence:** How reliable, current and well-supported are the underlying facts?

Every assessment should store a score/status, reason codes, evidence references, rule-set version, assessment timestamp and any missing information. Rules and thresholds must be configurable. Product compatibility must remain `not_assessed` or `unknown` until OSWAR Teck supplies supported-machine, sensor/data-input and deployment requirements. Do not infer compatibility solely from a company's industry.

### Later enhancement — supervised ML scoring

Machine learning is a future phase, not an MVP dependency. Consider it only after the CRM has accumulated enough clean, representative and permissioned historical outcomes, such as qualified/disqualified, contacted/replied, demo completed, opportunity won/lost and reason codes.

Before training:
- Define the prediction target and prediction time (avoid using information that became known after the outcome).
- Check sample size, class imbalance, industry/region bias and label quality.
- Establish a time-based holdout set and compare against simple baselines.
- Evaluate calibration, precision/recall, ranking lift and business usefulness, not just accuracy.
- Keep explanations and human override available.
- Monitor drift and retrain only with controlled evaluation.

Potential future models include logistic regression and gradient-boosted trees. The PRISM profiling-before-scoring research can inform later experimentation, but its reported results must not be assumed to transfer to OSWAR Teck's Indian manufacturing market.

## 17.5 Future work — after Problem 1 has a stable vertical slice

The following should be researched and implemented in their own discussions, not pulled into Problem 1 prematurely:

| Future area | Later scope | Dependency on Problem 1 |
|---|---|---|
| Problem 2: AI voice calls | Inbound/outbound voice, AI disclosure, consent, interruption handling, live handoff | Uses verified company/contact and qualification context |
| Problem 3: Conversation management | Email, WhatsApp, web chat, unified identity, transcripts, summaries and objections | Attaches interactions to canonical account/contact records |
| Problem 4: Follow-ups and demos | Tasks, callbacks, reminders, calendar availability, booking and rescheduling | Uses lead/contact ownership, status and next-action fields |
| Problem 5: Close and grow accounts | Quote creation, pricing rules, negotiation limits, buyer approval, PO, payment/order tracking and delivery handoff | Converts qualified accounts into deals and customer accounts |
| Problem 6: Pipeline and analytics | Deal stages, owners, stalled deals, revenue forecast by representative/region and KPI dashboards | Uses shared account, lead, activity, deal and order data |
| ML scoring | Predictive lead ranking trained from real outcomes | Requires reliable historical labels from later sales modules |

Do not implement all future capabilities now. However, keep stable IDs, account/contact links, activity history, ownership, timestamps and audit fields so later modules can integrate without replacing the Problem 1 data model.

## 17.6 Research and build cadence

Use this repeatable cycle for each of the six problems:

**Research → Refine requirements → Compare existing approaches → Decide architecture → Define data/API contracts → Implement a vertical slice → Test → Document decisions → Move to the next problem.**

Research on the next problem may run in parallel with implementation of the current one, but avoid making irreversible shared-schema decisions based only on an unresearched assumption. When later research reveals a required shared field or relationship, update the data model through versioned migrations and document the reason.

At the end of each problem, update this master brief with:
- Confirmed requirements and non-goals.
- Accepted technology and provider decisions.
- Data model/API changes.
- Completed and deferred features.
- Tests and acceptance results.
- Open questions and dependencies on other problems.

---

# 18. Authoritative coding-agent execution brief

The coding agent must interpret project scope using these priorities:

1. **Project-level mandate:** Build a custom OSWAR Teck CRM and agentic sales portal in our own codebase. Existing CRM products are research references only, never the delivered portal foundation.
2. **Current work item:** Problem 1 — Find and qualify leads — using the India / steel / automobile / textile ICP.
3. **Current implementation style:** Modular monolith, shared PostgreSQL system of record, background jobs, typed provider adapters and deterministic qualification.
4. **Future items:** Problems 2–6 and ML scoring are planned later. Do not implement them early unless a small shared interface is required and documented.
5. **External services:** Use only approved, replaceable APIs for specific functions. They supply data or capabilities; they do not replace our portal or become the canonical CRM database.
6. **No invented company facts:** Product compatibility, supported assets, commercial terms, discount limits, service regions and customer references must come from OSWAR Teck or clearly labelled test fixtures.
7. **No silent architecture changes:** If a different library, framework, provider or schema is preferable, explain the reason, trade-offs and migration impact, then update the decision log.
8. **Build and verify incrementally:** Start with a testable vertical slice, automated tests and seeded demo data. Do not claim external API integration works without a real successful integration test or a clearly labelled mock.

### Immediate first coding milestone

Build the Problem 1 foundation and one complete workflow:

- Custom portal shell and Lead Intelligence navigation.
- Discovery campaign creation for India and the three target industries.
- Shared account, facility, contact and lead schema with source/evidence records.
- A mock/fixture discovery provider and CSV import so the workflow works without credentials.
- BullMQ job creation, worker processing, status and safe retries.
- Company normalization, exact duplicate detection and possible-duplicate review.
- Deterministic qualification output with visible reasons and unknown states.
- Review screen and prospect list showing the saved records.
- Unit/integration tests for the main workflow.

Then connect the first approved real provider and run the India data-quality pilot before expanding discovery volume or paying for large enrichment batches.
