require('dotenv').config();
const {
  Client,
  GatewayIntentBits,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionsBitField,
  EmbedBuilder
} = require('discord.js');

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers]
});

// CONFIG
const CONFIG = {
  GUILD_ID: '1117532278613090446',

  CANAL_VERIFICACAO: '1500904029126000791',
  CANAL_STAFF: '1500909038618280017',

  CARGO_AMIGO: '1500904132091973835',
  CARGO_EQUIPE: '1500904170440491119',
  CARGO_EDITOR: '1500904060415512597',
  CARGO_RANDOM: '1500904201687924807',
  CARGO_STAFF: '1500908352971210968',

  CARGO_VERIFICADO: '1500914928847032321'
};

// anti spam
const jaVerificados = new Set();

client.on('ready', async () => {
  console.log(`PRO ONLINE: ${client.user.tag}`);

  // ✅ COMANDO INSTANTÂNEO NO SERVIDOR
  const guild = client.guilds.cache.get(CONFIG.GUILD_ID);

  if (guild) {
    await guild.commands.create({
      name: 'verificacao',
      description: 'Enviar painel de verificação'
    });
  }
});

// entrada
client.on('guildMemberAdd', async (member) => {
  const canal = member.guild.channels.cache.get(CONFIG.CANAL_VERIFICACAO);
  if (!canal) return;

  const menu = new StringSelectMenuBuilder()
    .setCustomId('verificacao')
    .setPlaceholder('Escolha sua função')
    .addOptions([
      { label: 'Amigo', value: 'amigo' },
      { label: 'Equipe', value: 'equipe' },
      { label: 'Editor', value: 'editor' },
      { label: 'Random', value: 'random' }
    ]);

  canal.send({
    content: `${member}`,
    components: [new ActionRowBuilder().addComponents(menu)]
  });
});

client.on('interactionCreate', async (interaction) => {

  // 🔹 COMANDO /verificacao
  if (interaction.isChatInputCommand()) {
    if (interaction.commandName === 'verificacao') {

      if (!interaction.member.roles.cache.has(CONFIG.CARGO_STAFF)) {
        return interaction.reply({ content: 'Sem permissão.', ephemeral: true });
      }

      const menu = new StringSelectMenuBuilder()
        .setCustomId('verificacao')
        .setPlaceholder('Escolha sua função')
        .addOptions([
          { label: 'Amigo', value: 'amigo' },
          { label: 'Equipe', value: 'equipe' },
          { label: 'Editor', value: 'editor' },
          { label: 'Random', value: 'random' }
        ]);

      await interaction.channel.send({
        content: '📋 Faça sua verificação:',
        components: [new ActionRowBuilder().addComponents(menu)]
      });

      return interaction.reply({ content: 'Painel enviado!', ephemeral: true });
    }
  }

  // 🚫 anti multi
  if (interaction.user && jaVerificados.has(interaction.user.id)) {
    return interaction.reply({
      content: 'Você já fez sua verificação.',
      ephemeral: true
    });
  }

  // MENU
  if (interaction.isStringSelectMenu()) {
    const escolha = interaction.values[0];

    if (escolha === 'random') {
      await interaction.member.roles.add(CONFIG.CARGO_RANDOM);
      jaVerificados.add(interaction.user.id);
      return interaction.reply({ content: 'Acesso liberado!', ephemeral: true });
    }

    if (escolha === 'amigo' || escolha === 'equipe') {
      const modal = new ModalBuilder()
        .setCustomId(`form_${escolha}`)
        .setTitle(`Verificação - ${escolha}`);

      const input = new TextInputBuilder()
        .setCustomId('resposta')
        .setLabel(escolha === 'amigo' ? 'Quem é seu amigo?' : 'Quem te recrutou?')
        .setStyle(TextInputStyle.Short);

      modal.addComponents(new ActionRowBuilder().addComponents(input));
      return interaction.showModal(modal);
    }

    if (escolha === 'editor') {
      const canal = await interaction.guild.channels.create({
        name: `ticket-${interaction.user.username}`,
        type: ChannelType.GuildText,
        permissionOverwrites: [
          {
            id: interaction.guild.id,
            deny: [PermissionsBitField.Flags.ViewChannel]
          },
          {
            id: interaction.user.id,
            allow: [PermissionsBitField.Flags.ViewChannel]
          },
          {
            id: CONFIG.CARGO_STAFF,
            allow: [PermissionsBitField.Flags.ViewChannel]
          }
        ]
      });

      const fecharBtn = new ButtonBuilder()
        .setCustomId('fechar_ticket')
        .setLabel('Fechar Ticket')
        .setStyle(ButtonStyle.Danger);

      canal.send({
        content: `🎫 ${interaction.user}`,
        components: [new ActionRowBuilder().addComponents(fecharBtn)]
      });

      jaVerificados.add(interaction.user.id);

      return interaction.reply({ content: 'Ticket criado!', ephemeral: true });
    }
  }

  // FORM
  if (interaction.isModalSubmit()) {
    const staffChannel = interaction.guild.channels.cache.get(CONFIG.CANAL_STAFF);
    const resposta = interaction.fields.getTextInputValue('resposta');
    const tipo = interaction.customId.split('_')[1];

    const cargo = tipo === 'amigo' ? CONFIG.CARGO_AMIGO : CONFIG.CARGO_EQUIPE;

    const embed = new EmbedBuilder()
      .setTitle('Nova Verificação')
      .addFields(
        { name: 'Usuário', value: `<@${interaction.user.id}>` },
        { name: 'Tipo', value: tipo },
        { name: 'Resposta', value: resposta }
      );

    const approve = new ButtonBuilder()
      .setCustomId(`aprovar_${interaction.user.id}_${cargo}`)
      .setLabel('Aprovar')
      .setStyle(ButtonStyle.Success);

    const reject = new ButtonBuilder()
      .setCustomId(`recusar_${interaction.user.id}`)
      .setLabel('Recusar')
      .setStyle(ButtonStyle.Danger);

    staffChannel.send({
      embeds: [embed],
      components: [new ActionRowBuilder().addComponents(approve, reject)]
    });

    return interaction.reply({ content: 'Enviado para análise.', ephemeral: true });
  }

  // BOTÕES
  if (interaction.isButton()) {

    if (interaction.customId === 'fechar_ticket') {
      return interaction.channel.delete();
    }

    if (!interaction.member.roles.cache.has(CONFIG.CARGO_STAFF)) {
      return interaction.reply({ content: 'Sem permissão.', ephemeral: true });
    }

    const [acao, userId, cargoId] = interaction.customId.split('_');
    const membro = await interaction.guild.members.fetch(userId);

    if (acao === 'aprovar') {
      await membro.roles.add(cargoId);
      await membro.roles.add(CONFIG.CARGO_VERIFICADO);

      jaVerificados.add(userId);

      return interaction.update({
        content: `✅ Aprovado <@${userId}>`,
        embeds: [],
        components: []
      });
    }

    if (acao === 'recusar') {
      jaVerificados.add(userId);

      return interaction.update({
        content: `❌ Recusado <@${userId}>`,
        embeds: [],
        components: []
      });
    }
  }
});

client.login(process.env.TOKEN);