## ⚙️ Cloudflare Worker Setup Guide (Z.ai Proxy)

This guide provides the Markdown text for the setup instructions based on the provided generic Z.ai proxy code.

---

### Prerequisites

You must have an active Cloudflare account and the `ZAI_API_KEY` obtained from Z.ai.

### Deployment Instructions

Follow these steps to set up and deploy the Cloudflare Worker:

#### 1. Create the Worker

1.  Log in to your **Cloudflare Dashboard**.
2.  Navigate to the **Workers & Pages** section.
3.  Click the **Create Application** button, and then select **Create Worker**.
4.  Give your Worker a name (e.g., `zai-openai-proxy`) and click **Deploy**.

#### 2. Configure Environment Variables

For security, the Z.ai API key is stored as an environment variable (Secret).

1.  On your deployed Worker's page, click the **Settings** tab.
2.  Go to the **Variables** section.
3.  Click **Add variable** under the **Environment Variables** heading.
4.  Set the following configuration:
    * **Variable Name:** `ZAI_API_KEY`
    * **Value:** Paste your actual Z.ai API key here.
5.  Click **Save and deploy** (or ensure the change is saved).

#### 3. Insert the Code

1.  Go back to the **Summary** tab of your Worker and click **Edit Code**.
2.  Replace the default code with the final generic Z.ai proxy code provided in the last response.
3.  Click **Save and Deploy**.

### Client Usage

After deployment, your Worker URL (e.g., `https://your-worker-name.workers.dev`) acts as your OpenAI base URL.

* **API Endpoint:** Append the standard OpenAI chat completions endpoint:
    `https://your-worker-name.workers.dev/v1/chat/completions`

* **Request Requirement:** When making requests, ensure the `model` parameter contains a model name recognized by Z.ai (e.g., `glm-4.6`, or other supported models).
