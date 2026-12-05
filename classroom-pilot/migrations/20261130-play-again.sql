begin;

alter function public.keyboard_pilot(text,text,text,jsonb) rename to keyboard_pilot_before_replay;
revoke all on function public.keyboard_pilot_before_replay(text,text,text,jsonb) from public,anon,authenticated,service_role;

create function public.keyboard_pilot(p_action text,p_pin text,p_token text,p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  room keyboard_pilot_rooms;
  current_round integer;
begin
  if p_action not in ('replay','answer','finish','grid-finish','audio-ended','skip-excerpt','reveal','next') then
    return public.keyboard_pilot_before_replay(p_action,p_pin,p_token,p_data);
  end if;

  -- Match the existing service lock order before checking the round or changing it.
  perform 1 from keyboard_pilot_settings where id=true for update;
  select * into room from keyboard_pilot_rooms where pin=p_pin and expires>=now() for update;
  if not found then
    return public.keyboard_pilot_before_replay(p_action,p_pin,p_token,p_data);
  end if;
  current_round:=coalesce((room.state->>'replayRound')::integer,0);
  if p_action='replay' and room.host_hash is distinct from p_token then
    raise exception 'Only the teacher can restart the game.';
  end if;
  if coalesce(p_data->>'replayRound','0')<>current_round::text then
    return public.keyboard_pilot_before_replay('read',p_pin,p_token,'{}');
  end if;
  if p_action<>'replay' then
    return public.keyboard_pilot_before_replay(p_action,p_pin,p_token,p_data);
  end if;
  if room.state->>'phase'='lobby' then
    raise exception 'Start the game before playing again.';
  end if;

  if room.state->>'dominoes'='true' and room.state->>'phase'='finished' then
    update keyboard_pilot_rooms
    set state=state||jsonb_build_object('replayRound',current_round+1),
        expires=greatest(expires,now()+interval '2 hours')
    where pin=p_pin;
    return public.keyboard_pilot_before_replay('next',p_pin,p_token,'{}');
  end if;

  update keyboard_pilot_rooms
  set state=(room.state-array['startedAt','stoppedAt','finishedAt','deadline','winner','winners',
                              'finishReason','excerptPlayback','lineup','dealt'])
      ||jsonb_build_object('phase','lobby','index',0,'replayRound',current_round+1)
      ||case when room.state ? 'seed' then jsonb_build_object('seed',floor(random()*4294967296)::bigint)
             else '{}'::jsonb end,
      players=(select coalesce(jsonb_agg(
        jsonb_build_object('token',player->'token','name',player->'name','symbol',player->'symbol',
          'assignedName',coalesce(player->'assignedName',player->'name'),'score',0,'answer',null,
          'answered',false,'streak',0,'previousRank',position,'attempt',0,'questionIndex',0)
        order by position),'[]'::jsonb)
        from jsonb_array_elements(room.players) with ordinality as roster(player,position)),
      expires=greatest(expires,now()+interval '2 hours')
  where pin=p_pin;
  return public.keyboard_pilot_before_replay('start',p_pin,p_token,'{}');
end;
$$;

revoke all on function public.keyboard_pilot(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.keyboard_pilot(text,text,text,jsonb) to service_role;
commit;
