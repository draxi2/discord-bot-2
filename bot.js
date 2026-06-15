const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');

// Les valeurs viennent des variables d'environnement (configurées sur Render)
const TOKEN             = process.env.TOKEN;
const CHANNEL_CLIENT_ID = process.env.CHANNEL_CLIENT_ID;
const CHANNEL_ADMIN_ID  = process.env.CHANNEL_ADMIN_ID;

if (!TOKEN || !CHANNEL_CLIENT_ID || !CHANNEL_ADMIN_ID) {
  console.error('❌ Variables d\'environnement manquantes. Vérifie TOKEN, CHANNEL_CLIENT_ID et CHANNEL_ADMIN_ID sur Render.');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions,
  ]
});

client.once('ready', () => {
  console.log(`✅ Bot connecté : ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  if (message.channelId !== CHANNEL_CLIENT_ID) return;

  // Vérifie qu'une image est jointe
  const image = message.attachments.find(a => a.contentType?.startsWith('image/'));

  if (!image) {
    await message.reply('❌ Merci de joindre une **image** de ta preuve de commande.');
    return;
  }

  // Récupère le channel admin
  const adminChannel = await client.channels.fetch(CHANNEL_ADMIN_ID);

  const embed = new EmbedBuilder()
    .setTitle('📦 Nouvelle preuve de commande')
    .setColor(0xF59E0B)
    .setImage(image.url)
    .addFields(
      { name: 'Utilisateur', value: `${message.author} (${message.author.tag})`, inline: true },
      { name: 'Date',        value: new Date().toLocaleString('fr-FR'), inline: true },
      { name: 'Message',     value: message.content || '(aucun texte joint)' }
    )
    .setFooter({ text: `ID message : ${message.id}` });

  const adminMsg = await adminChannel.send({ embeds: [embed] });

  // Réactions pour valider / refuser
  await adminMsg.react('✅');
  await adminMsg.react('❌');

  // Confirmation au client
  await message.reply('✅ Ta preuve a bien été reçue ! Elle sera vérifiée sous peu.');

  // Écoute la réaction de l'admin (24h max)
  const filter = (reaction, user) =>
    ['✅', '❌'].includes(reaction.emoji.name) && !user.bot;

  const collector = adminMsg.createReactionCollector({ filter, max: 1, time: 86_400_000 });

  collector.on('collect', async (reaction) => {
    if (reaction.emoji.name === '✅') {
      await message.reply('🎉 Ta commande a été **validée** par l\'équipe ! Merci.');
      await adminMsg.edit({
        embeds: [EmbedBuilder.from(embed).setColor(0x22C55E).setTitle('✅ Commande validée')]
      });
    } else {
      await message.reply('❌ Ta commande a été **refusée**. Contacte un admin pour plus d\'informations.');
      await adminMsg.edit({
        embeds: [EmbedBuilder.from(embed).setColor(0xEF4444).setTitle('❌ Commande refusée')]
      });
    }
  });
});

client.login(TOKEN);
