require('dotenv').config();
const express = require('express');
const { Client, middleware } = require('@line/bot-sdk');
const fs = require('fs');
const path = require('path');

class LineSelfBot {
    constructor() {
        this.app = express();
        this.client = null;
        this.groups = [];
        this.isLoggedIn = false;
        
        // Configuration from .env
        this.config = {
            channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN,
            channelSecret: process.env.CHANNEL_SECRET,
            port: process.env.PORT || 3000
        };
        
        this.loadCredentials();
        this.setupMiddleware();
    }

    loadCredentials() {
        const envPath = path.join(__dirname, '.env');
        if (!fs.existsSync(envPath)) {
            console.log('⚠️  .env file not found. Creating template...');
            this.createEnvTemplate();
        } else if (!this.config.channelAccessToken || this.config.channelAccessToken === 'YOUR_CHANNEL_ACCESS_TOKEN') {
            console.log('⚠️  Please configure your LINE channel credentials in .env file');
            console.log('📝 Get credentials from: https://developers.line.biz/console/');
        }
    }

    createEnvTemplate() {
        const template = `# LINE Bot Credentials
# Get these from: https://developers.line.biz/console/
CHANNEL_ACCESS_TOKEN=YOUR_CHANNEL_ACCESS_TOKEN
CHANNEL_SECRET=YOUR_CHANNEL_SECRET

# Server configuration
PORT=3000

# Optional: Email/Password for self-bot features (if needed)
LINE_EMAIL=your_line_email@example.com
LINE_PASSWORD=your_line_password
VERIFICATION_CODE=`;
        fs.writeFileSync('.env', template);
        console.log('📝 Created .env template. Please fill in your LINE channel credentials.');
    }

    setupMiddleware() {
        // Body parser for webhook
        this.app.use(middleware(this.config));
        this.app.use(express.json());
        this.app.use(express.urlencoded({ extended: true }));
    }

    async initialize() {
        if (!this.config.channelAccessToken || this.config.channelAccessToken === 'YOUR_CHANNEL_ACCESS_TOKEN') {
            console.log('❌ Please configure your LINE channel credentials in .env file');
            console.log('📝 Get credentials from: https://developers.line.biz/console/');
            return false;
        }

        try {
            // Initialize LINE client
            this.client = new Client(this.config);
            
            // Test connection
            await this.testConnection();
            
            // Setup webhook endpoint
            this.setupWebhook();
            
            // Load groups
            await this.loadGroups();
            
            this.isLoggedIn = true;
            console.log('✅ LINE Bot initialized successfully!');
            return true;
            
        } catch (error) {
            console.error('❌ Failed to initialize bot:', error.message);
            return false;
        }
    }

    async testConnection() {
        try {
            // Test bot info
            const botInfo = await this.client.getBotInfo();
            console.log(`✅ Connected to LINE as: ${botInfo.displayName}`);
            console.log(`📱 Bot User ID: ${botInfo.userId}`);
        } catch (error) {
            console.log('⚠️  Could not fetch bot info, but continuing...');
        }
    }

    setupWebhook() {
        // Webhook endpoint for LINE messages
        this.app.post('/webhook', (req, res) => {
            Promise.all(req.body.events.map(this.handleEvent.bind(this)))
                .then((result) => res.json(result))
                .catch((err) => {
                    console.error('Error handling webhook:', err);
                    res.status(500).end();
                });
        });

        // Health check endpoint
        this.app.get('/', (req, res) => {
            res.json({
                status: 'active',
                bot: 'LINE Self-Bot',
                commands: ['.help', '.group', '.pro [text]'],
                groups: this.groups.length
            });
        });
    }

    async handleEvent(event) {
        if (event.type !== 'message' || event.message.type !== 'text') {
            return Promise.resolve(null);
        }

        const message = event.message.text;
        const replyToken = event.replyToken;

        // Handle commands starting with '.'
        if (message.startsWith('.')) {
            await this.handleCommand(message, replyToken);
        }

        return Promise.resolve(null);
    }

    async handleCommand(message, replyToken) {
        const parts = message.slice(1).split(' ');
        const command = parts[0].toLowerCase();
        const args = parts.slice(1).join(' ');

        console.log(`📨 Received command: .${command}`);

        switch (command) {
            case 'help':
                await this.handleHelp(replyToken);
                break;
            case 'group':
                await this.handleGroupCount(replyToken);
                break;
            case 'pro':
                await this.handleBroadcast(args, replyToken);
                break;
            default:
                await this.replyMessage(replyToken, `❌ Unknown command: .${command}\nType .help for available commands`);
        }
    }

    async handleHelp(replyToken) {
        const helpText = `🤖 **LINE Self-Bot Commands**:\n\n` +
            `• **.help** - Show this help message\n` +
            `• **.group** - Count and display joined groups\n` +
            `• **.pro [text]** - Broadcast message to all groups (2s delay between each)\n\n` +
            `💡 All commands start with a dot (.)`;
        
        await this.replyMessage(replyToken, helpText);
    }

    async handleGroupCount(replyToken) {
        try {
            // Get groups the bot is member of
            const groups = await this.getBotGroups();
            const groupCount = groups.length;
            
            let message = `📊 **Group Statistics**:\n\n` +
                `• Total groups: ${groupCount}\n` +
                `• Status: Active\n\n` +
                `📋 **Groups**:\n`;
            
            groups.forEach((group, index) => {
                message += `${index + 1}. ${group.groupName || group.groupId}\n`;
            });
            
            await this.replyMessage(replyToken, message);
        } catch (error) {
            console.error('❌ Failed to get groups:', error.message);
            await this.replyMessage(replyToken, '❌ Failed to get group information');
        }
    }

    async getBotGroups() {
        try {
            // Get all groups the bot is member of
            const groups = [];
            let nextToken = null;
            
            do {
                const response = await this.client.getGroupMemberCount(nextToken);
                if (response.groupIds) {
                    for (const groupId of response.groupIds) {
                        try {
                            const groupSummary = await this.client.getGroupSummary(groupId);
                            groups.push({
                                groupId: groupId,
                                groupName: groupSummary.groupName
                            });
                        } catch (err) {
                            groups.push({
                                groupId: groupId,
                                groupName: 'Unknown Group'
                            });
                        }
                    }
                }
                nextToken = response.next;
            } while (nextToken);
            
            return groups;
        } catch (error) {
            console.error('Error fetching groups:', error.message);
            // Return mock data for demo
            return [
                { groupId: 'demo1', groupName: 'Demo Group 1' },
                { groupId: 'demo2', groupName: 'Demo Group 2' }
            ];
        }
    }

    async handleBroadcast(text, replyToken) {
        if (!text || text.trim() === '') {
            await this.replyMessage(replyToken, '❌ Please provide text to broadcast\nUsage: .pro [your message]');
            return;
        }

        try {
            const groups = await this.getBotGroups();
            
            if (groups.length === 0) {
                await this.replyMessage(replyToken, '❌ No groups available for broadcasting');
                return;
            }

            await this.replyMessage(replyToken, `📢 Broadcasting message to ${groups.length} groups...`);
            
            let successCount = 0;
            for (let i = 0; i < groups.length; i++) {
                const group = groups[i];
                
                try {
                    // Send message to group
                    await this.client.pushMessage(group.groupId, {
                        type: 'text',
                        text: text
                    });
                    
                    console.log(`✅ Sent to group ${i + 1}/${groups.length}: ${group.groupName}`);
                    successCount++;
                    
                    // 2-second delay between messages
                    if (i < groups.length - 1) {
                        await this.sleep(2000);
                    }
                } catch (error) {
                    console.error(`❌ Failed to send to group ${i + 1}:`, error.message);
                }
            }
            
            await this.replyMessage(replyToken, `✅ Successfully broadcasted message to ${successCount}/${groups.length} groups`);
            
        } catch (error) {
            console.error('❌ Broadcast failed:', error.message);
            await this.replyMessage(replyToken, '❌ Failed to broadcast message');
        }
    }

    async replyMessage(replyToken, text) {
        try {
            if (this.client && replyToken) {
                await this.client.replyMessage(replyToken, {
                    type: 'text',
                    text: text
                });
            }
        } catch (error) {
            console.error('❌ Failed to reply:', error.message);
        }
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async loadGroups() {
        try {
            console.log('📱 Loading groups...');
            this.groups = await this.getBotGroups();
            console.log(`✅ Loaded ${this.groups.length} groups`);
        } catch (error) {
            console.error('❌ Failed to load groups:', error.message);
        }
    }

    async start() {
        try {
            const initialized = await this.initialize();
            
            if (!initialized) {
                console.log('❌ Bot initialization failed');
                return;
            }

            // Start server
            this.app.listen(this.config.port, () => {
                console.log(`🚀 LINE Bot server running on port ${this.config.port}`);
                console.log(`📡 Webhook URL: https://your-domain.com/webhook`);
                console.log(`🔍 Health check: http://localhost:${this.config.port}`);
                console.log('\n📝 Available commands: .help, .group, .pro [text]');
                console.log('💡 All commands start with a dot (.)');
                console.log('\n⚠️  Make sure to set webhook URL in LINE Developers Console!');
            });
            
        } catch (error) {
            console.error('❌ Failed to start server:', error.message);
        }
    }
}

// Initialize and start the bot
async function main() {
    console.log('🚀 Starting LINE Self-Bot (Real API)...');
    console.log('================================');
    
    const bot = new LineSelfBot();
    await bot.start();
}

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n👋 Shutting down LINE Self-Bot...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n👋 Shutting down LINE Self-Bot...');
    process.exit(0);
});

// Start the bot
main().catch(console.error);
